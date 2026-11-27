// SPDX-License-Identifier: GPL-3.0-or-later
//
// Minimal ZIP writer (stored entries, no compression, no ZIP64). Enough to
// download a Qucs project folder: schematics and datasets are small text
// files, and the browser/HTTP layer compresses downloads anyway.
#pragma once

#include <QtCore/QByteArray>
#include <QtCore/QDateTime>
#include <QtCore/QList>
#include <QtCore/QString>

namespace qucsweb {

class ZipWriter
{
public:
    // Adds a file. `path` uses '/' separators and is stored as UTF-8.
    void addFile(const QString &path, const QByteArray &data,
                 const QDateTime &modified = QDateTime::currentDateTime());
    // Adds a directory entry (`path` without trailing '/').
    void addDirectory(const QString &path, const QDateTime &modified = QDateTime::currentDateTime());
    // Returns the complete archive. The writer can still be used afterwards.
    QByteArray finish() const;
    int entryCount() const { return m_count; }

private:
    void addEntry(const QString &name, const QByteArray &data, const QDateTime &modified, bool isDir);

    QByteArray m_local;     // local headers + data
    QByteArray m_central;   // central directory
    int m_count = 0;
};

// Zips every file and sub-directory below `dir`. Entry names are prefixed
// with the directory's own name, so the archive unpacks into one folder.
QByteArray zipDirectory(const QString &dir, int *fileCount = nullptr);

// CRC-32 (IEEE 802.3), as used by ZIP.
quint32 zipCrc32(const QByteArray &data);

// ---- Reading (uploads are untrusted input) ---------------------------------

struct ZipEntry
{
    QString path;     // sanitised, '/'-separated, relative, no trailing '/'
    QByteArray data;  // empty for directories
    bool isDir = false;
    QDateTime modified;
};

struct ZipLimits
{
    qint64 maxTotalBytes = 256ll * 1024 * 1024;   // uncompressed, whole archive
    int maxEntries = 10000;
};

// Returns a safe relative path, or an empty string if the entry must be
// rejected (absolute path, "..", drive letter, empty, NUL, too deep).
QString sanitizeZipPath(const QString &name);

// Parses a ZIP archive (stored and deflate entries; no ZIP64, no
// encryption). Verifies every CRC-32 and enforces the limits. Entries with
// unsafe paths and macOS "__MACOSX/" metadata are skipped and counted in
// *skipped. Returns false with a user-readable *error on failure.
bool readZip(const QByteArray &zip, QList<ZipEntry> *entries, QString *error,
             int *skipped = nullptr, const ZipLimits &limits = {});

} // namespace qucsweb
