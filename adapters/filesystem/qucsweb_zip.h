// SPDX-License-Identifier: GPL-3.0-or-later
//
// Minimal ZIP writer (stored entries, no compression, no ZIP64). Enough to
// download a Qucs project folder: schematics and datasets are small text
// files, and the browser/HTTP layer compresses downloads anyway.
#pragma once

#include <QtCore/QByteArray>
#include <QtCore/QDateTime>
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
quint32 crc32(const QByteArray &data);

} // namespace qucsweb
