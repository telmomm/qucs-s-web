// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_zip.h"

#include <QtCore/QDir>
#include <QtCore/QDirIterator>
#include <QtCore/QFile>
#include <QtCore/QFileInfo>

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

quint32 crc32(const QByteArray &data)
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
    const quint32 crc = isDir ? 0 : crc32(data);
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
