// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_zip.h"

#include <QtCore/QDir>
#include <QtCore/QDirIterator>
#include <QtCore/QFile>
#include <QtCore/QFileInfo>
#include <QtCore/QObject>

#include <array>

namespace qucsweb {
namespace {

void put16(QByteArray &b, quint16 v)
{
    b.append(char(v & 0xff));
    b.append(char((v >> 8) & 0xff));
}

void put32(QByteArray &b, quint32 v)
{
    put16(b, quint16(v & 0xffff));
    put16(b, quint16(v >> 16));
}

// MS-DOS date/time, local time, 2-second resolution, years 1980-2107.
void dosDateTime(const QDateTime &dt, quint16 *time, quint16 *date)
{
    const QDateTime local = dt.isValid() ? dt.toLocalTime() : QDateTime::currentDateTime();
    const QDate d = local.date();
    const QTime t = local.time();
    const int year = qBound(1980, d.year(), 2107);
    *date = quint16(((year - 1980) << 9) | (d.month() << 5) | d.day());
    *time = quint16((t.hour() << 11) | (t.minute() << 5) | (t.second() / 2));
}

} // namespace

quint32 zipCrc32(const QByteArray &data)
{
    static const std::array<quint32, 256> table = [] {
        std::array<quint32, 256> t{};
        for (quint32 i = 0; i < 256; ++i) {
            quint32 c = i;
            for (int k = 0; k < 8; ++k)
                c = (c & 1) ? 0xEDB88320u ^ (c >> 1) : c >> 1;
            t[i] = c;
        }
        return t;
    }();
    quint32 crc = 0xFFFFFFFFu;
    for (const char ch : data)
        crc = table[(crc ^ quint8(ch)) & 0xff] ^ (crc >> 8);
    return crc ^ 0xFFFFFFFFu;
}

void ZipWriter::addFile(const QString &path, const QByteArray &data, const QDateTime &modified)
{
    addEntry(path, data, modified, false);
}

void ZipWriter::addDirectory(const QString &path, const QDateTime &modified)
{
    addEntry(path.endsWith(u'/') ? path : path + u'/', {}, modified, true);
}

void ZipWriter::addEntry(const QString &name, const QByteArray &data, const QDateTime &modified, bool isDir)
{
    const QByteArray fileName = name.toUtf8();
    const quint32 crc = isDir ? 0 : zipCrc32(data);
    const quint32 size = quint32(data.size());
    const quint32 offset = quint32(m_local.size());
    quint16 time = 0, date = 0;
    dosDateTime(modified, &time, &date);
    const quint16 flags = 1u << 11;   // file name is UTF-8

    // Local file header
    put32(m_local, 0x04034b50);
    put16(m_local, 20);               // version needed (2.0)
    put16(m_local, flags);
    put16(m_local, 0);                // method: stored
    put16(m_local, time);
    put16(m_local, date);
    put32(m_local, crc);
    put32(m_local, size);             // compressed size
    put32(m_local, size);             // uncompressed size
    put16(m_local, quint16(fileName.size()));
    put16(m_local, 0);                // extra field length
    m_local.append(fileName);
    m_local.append(data);

    // Central directory header
    put32(m_central, 0x02014b50);
    put16(m_central, (3 << 8) | 20);  // made by: UNIX, version 2.0
    put16(m_central, 20);
    put16(m_central, flags);
    put16(m_central, 0);
    put16(m_central, time);
    put16(m_central, date);
    put32(m_central, crc);
    put32(m_central, size);
    put32(m_central, size);
    put16(m_central, quint16(fileName.size()));
    put16(m_central, 0);              // extra
    put16(m_central, 0);              // comment
    put16(m_central, 0);              // disk number
    put16(m_central, 0);              // internal attributes
    // External attributes: UNIX mode in the high 16 bits, MS-DOS dir bit.
    const quint32 mode = isDir ? 040755u : 0100644u;
    put32(m_central, (mode << 16) | (isDir ? 0x10u : 0u));
    put32(m_central, offset);
    m_central.append(fileName);

    ++m_count;
}

QByteArray ZipWriter::finish() const
{
    QByteArray out = m_local;
    out.append(m_central);
    put32(out, 0x06054b50);           // end of central directory
    put16(out, 0);
    put16(out, 0);
    put16(out, quint16(m_count));
    put16(out, quint16(m_count));
    put32(out, quint32(m_central.size()));
    put32(out, quint32(m_local.size()));
    put16(out, 0);                    // comment length
    return out;
}

QByteArray zipDirectory(const QString &dirPath, int *fileCount)
{
    const QDir dir(dirPath);
    const QString root = QFileInfo(dirPath).fileName();
    ZipWriter zip;
    zip.addDirectory(root, QFileInfo(dirPath).lastModified());
    int files = 0;
    QDirIterator it(dirPath, QDir::AllEntries | QDir::NoDotAndDotDot | QDir::Hidden,
                    QDirIterator::Subdirectories);
    QStringList paths;
    while (it.hasNext())
        paths << it.next();
    paths.sort();   // deterministic archive order
    for (const QString &path : std::as_const(paths)) {
        const QFileInfo info(path);
        const QString name = root + u'/' + dir.relativeFilePath(path);
        if (info.isDir()) {
            zip.addDirectory(name, info.lastModified());
        } else {
            QFile f(path);
            if (!f.open(QIODevice::ReadOnly))
                continue;
            zip.addFile(name, f.readAll(), info.lastModified());
            ++files;
        }
    }
    if (fileCount)
        *fileCount = files;
    return zip.finish();
}

} // namespace qucsweb

// ---- Reading ----------------------------------------------------------------

#include <zlib.h>   // Qt's bundled zlib (Qt6::ZlibPrivate, z_-prefixed symbols)

namespace qucsweb {
namespace {

quint16 get16(const QByteArray &b, qint64 at)
{
    return quint16(quint8(b[at])) | quint16(quint8(b[at + 1])) << 8;
}

quint32 get32(const QByteArray &b, qint64 at)
{
    return quint32(get16(b, at)) | quint32(get16(b, at + 2)) << 16;
}

QDateTime fromDos(quint16 time, quint16 date)
{
    const QDate d(1980 + (date >> 9), (date >> 5) & 0x0f, date & 0x1f);
    const QTime t(time >> 11, (time >> 5) & 0x3f, (time & 0x1f) * 2);
    return QDateTime(d.isValid() ? d : QDate(1980, 1, 1), t.isValid() ? t : QTime(0, 0));
}

bool inflateRaw(const char *src, qint64 srcSize, qint64 expected, QByteArray *out)
{
    out->resize(expected);
    z_stream zs{};
    if (inflateInit2(&zs, -MAX_WBITS) != Z_OK)   // raw deflate, no zlib header
        return false;
    zs.next_in = reinterpret_cast<Bytef *>(const_cast<char *>(src));
    zs.avail_in = uInt(srcSize);
    zs.next_out = reinterpret_cast<Bytef *>(out->data());
    zs.avail_out = uInt(expected);
    const int rc = inflate(&zs, Z_FINISH);
    const bool ok = rc == Z_STREAM_END && qint64(zs.total_out) == expected;
    inflateEnd(&zs);
    return ok;
}

} // namespace

QString sanitizeZipPath(const QString &name)
{
    if (name.contains(QChar(0)))
        return {};
    QString p = name;
    p.replace(u'\\', u'/');
    if (p.startsWith(u'/') || (p.size() > 1 && p.at(1) == u':'))
        return {};   // absolute or drive letter
    QStringList parts;
    const auto segments = p.split(u'/', Qt::SkipEmptyParts);
    for (const QString &seg : segments) {
        if (seg == QLatin1String("."))
            continue;
        if (seg == QLatin1String(".."))
            return {};   // never climb out of the destination
        parts << seg;
    }
    if (parts.isEmpty() || parts.size() > 32)
        return {};
    return parts.join(u'/');
}

bool readZip(const QByteArray &zip, QList<ZipEntry> *entries, QString *error, int *skipped,
             const ZipLimits &limits)
{
    auto fail = [error](const QString &msg) { if (error) *error = msg; return false; };
    entries->clear();
    if (skipped)
        *skipped = 0;
    const qint64 n = zip.size();
    if (n < 22)
        return fail(QObject::tr("Not a ZIP archive (too small)."));

    // Find the End Of Central Directory record (it may be followed by a comment).
    qint64 eocd = -1;
    for (qint64 i = n - 22; i >= qMax<qint64>(0, n - 22 - 65535); --i) {
        if (get32(zip, i) == 0x06054b50) {
            eocd = i;
            break;
        }
    }
    if (eocd < 0)
        return fail(QObject::tr("Not a ZIP archive (no central directory)."));
    const int count = get16(zip, eocd + 10);
    const quint32 cdSize = get32(zip, eocd + 12);
    const quint32 cdOffset = get32(zip, eocd + 16);
    if (count == 0xffff || cdOffset == 0xffffffffu)
        return fail(QObject::tr("ZIP64 archives are not supported."));
    if (count > limits.maxEntries)
        return fail(QObject::tr("The archive has too many entries (%1).").arg(count));
    if (qint64(cdOffset) + cdSize > eocd)
        return fail(QObject::tr("Corrupt ZIP archive (central directory)."));

    qint64 total = 0;
    qint64 pos = cdOffset;
    for (int i = 0; i < count; ++i) {
        if (pos + 46 > eocd || get32(zip, pos) != 0x02014b50)
            return fail(QObject::tr("Corrupt ZIP archive (entry %1).").arg(i + 1));
        const quint16 flags = get16(zip, pos + 8);
        const quint16 method = get16(zip, pos + 10);
        const quint16 time = get16(zip, pos + 12), date = get16(zip, pos + 14);
        const quint32 crc = get32(zip, pos + 16);
        const quint32 csize = get32(zip, pos + 20), usize = get32(zip, pos + 24);
        const quint16 nameLen = get16(zip, pos + 28), extraLen = get16(zip, pos + 30),
                      commentLen = get16(zip, pos + 32);
        const quint32 localOffset = get32(zip, pos + 42);
        if (pos + 46 + nameLen > eocd)
            return fail(QObject::tr("Corrupt ZIP archive (entry name)."));
        const QByteArray rawName = zip.mid(pos + 46, nameLen);
        pos += 46 + nameLen + extraLen + commentLen;

        const QString name = (flags & (1u << 11)) ? QString::fromUtf8(rawName) : QString::fromLatin1(rawName);
        const bool isDir = name.endsWith(u'/') || name.endsWith(u'\\');
        const QString safe = sanitizeZipPath(name);
        if (safe.isEmpty() || safe == QLatin1String("__MACOSX") || safe.startsWith(QLatin1String("__MACOSX/"))
            || QFileInfo(safe).fileName() == QLatin1String(".DS_Store")) {
            if (skipped)
                ++*skipped;
            continue;
        }
        if (flags & 1u)
            return fail(QObject::tr("Encrypted ZIP entries are not supported (%1).").arg(safe));
        if (usize == 0xffffffffu || csize == 0xffffffffu)
            return fail(QObject::tr("ZIP64 archives are not supported."));

        ZipEntry e;
        e.path = safe;
        e.isDir = isDir;
        e.modified = fromDos(time, date);
        if (!isDir) {
            total += usize;
            if (total > limits.maxTotalBytes)
                return fail(QObject::tr("The archive is too large once extracted (limit %1 MB).")
                                .arg(limits.maxTotalBytes / (1024 * 1024)));
            if (qint64(localOffset) + 30 > n || get32(zip, localOffset) != 0x04034b50)
                return fail(QObject::tr("Corrupt ZIP archive (local header of %1).").arg(safe));
            const qint64 dataAt = qint64(localOffset) + 30 + get16(zip, localOffset + 26)
                                  + get16(zip, localOffset + 28);
            if (dataAt + csize > n)
                return fail(QObject::tr("Corrupt ZIP archive (data of %1).").arg(safe));
            if (method == 0) {
                if (csize != usize)
                    return fail(QObject::tr("Corrupt ZIP archive (size of %1).").arg(safe));
                e.data = zip.mid(dataAt, csize);
            } else if (method == 8) {
                if (!inflateRaw(zip.constData() + dataAt, csize, usize, &e.data))
                    return fail(QObject::tr("Could not decompress %1.").arg(safe));
            } else {
                return fail(QObject::tr("Unsupported compression method %1 in %2.").arg(method).arg(safe));
            }
            if (zipCrc32(e.data) != crc)
                return fail(QObject::tr("Checksum error in %1: the archive is damaged.").arg(safe));
        }
        entries->append(e);
    }
    return true;
}

} // namespace qucsweb
