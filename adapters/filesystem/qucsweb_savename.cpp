// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_savename.h"

#if defined(__EMSCRIPTEN__)

#include "qucsweb_filesmenu.h"

#include <QtCore/QDir>
#include <QtCore/QEvent>
#include <QtCore/QFileInfo>
#include <QtCore/QPointer>
#include <QtCore/QRegularExpression>
#include <QtCore/QTimer>
#include <QtWidgets/QApplication>
#include <QtWidgets/QDialog>
#include <QtWidgets/QDialogButtonBox>
#include <QtWidgets/QFileDialog>
#include <QtWidgets/QLabel>
#include <QtWidgets/QLineEdit>
#include <QtWidgets/QMainWindow>
#include <QtWidgets/QPushButton>
#include <QtWidgets/QVBoxLayout>

namespace qucsweb {
namespace {

// Title of the dialog upstream's QucsApp::saveAs() opens (qucs.cpp). The web
// build is English, so the title is not translated.
const QLatin1String kSaveAsTitle("Enter a Document Name");
// Title of upstream's QucsApp::slotFileOpen() dialog (File > Open from
// browser storage in the web build).
const QLatin1String kOpenTitle("Enter a Schematic Name");
const char *kHandledProperty = "qucsweb_save_name_handled";

// First extension of a name filter, e.g. ".sch" for "Schematic (*.sch)".
QString filterExtension(const QString &filter)
{
    static const QRegularExpression re(QStringLiteral("\\*(\\.[A-Za-z0-9]+)"));
    const QRegularExpressionMatch m = re.match(filter);
    return m.hasMatch() ? m.captured(1) : QString();
}

// Where the document goes: the folder upstream proposes (the open project or
// the document's own folder), unless that is the bare home directory or
// outside it, which on the desktop is "wherever the user last saved".
QString targetDirectory(const QFileDialog *dlg)
{
    const QString home = QDir::cleanPath(QDir::homePath());
    const QString dir = QDir::cleanPath(dlg->directory().absolutePath());
    if (dir == home || !dir.startsWith(home + u'/'))
        return workspaceDir();
    return dir;
}

// "untitled.sch", or "untitled1.sch", ... if that file already exists.
QString unusedName(const QString &dir, const QString &ext)
{
    const QDir d(dir);
    QString name = QStringLiteral("untitled") + ext;
    for (int i = 1; QFileInfo::exists(d.filePath(name)); ++i)
        name = QStringLiteral("untitled%1").arg(i) + ext;
    return name;
}

// Asks for the name in place of upstream's file dialog. Returns the full path,
// or an empty string when cancelled.
QString askName(QFileDialog *fileDialog)
{
    const QString dir = targetDirectory(fileDialog);
    const QString filterExt = filterExtension(fileDialog->selectedNameFilter());
    const bool schematicLike = filterExt == QLatin1String(".sch") || filterExt == QLatin1String(".sym");

    // A document that already has a name (Save as): propose that name.
    QString proposed;
    if (auto *edit = fileDialog->findChild<QLineEdit *>(QStringLiteral("fileNameEdit")))
        proposed = safeFileName(edit->text());
    if (proposed.isEmpty())
        proposed = unusedName(dir, schematicLike ? filterExt : QStringLiteral(".txt"));

    QDialog dialog(fileDialog->parentWidget(), Qt::Dialog | Qt::CustomizeWindowHint | Qt::WindowTitleHint
                                                   | Qt::WindowCloseButtonHint);
    QDialog *prompt = &dialog;
    prompt->setWindowTitle(QObject::tr("Save"));

    auto *layout = new QVBoxLayout(prompt);
    auto *label = new QLabel(schematicLike ? QObject::tr("Name:")
                                           : QObject::tr("Name (with its extension, e.g. model.va):"),
                             prompt);
    auto *edit = new QLineEdit(proposed, prompt);
    edit->setMinimumWidth(320);
    label->setBuddy(edit);
    auto *note = new QLabel(QObject::tr("Your work is kept in this browser. "
                                        "File > Save to computer... also puts a copy on your computer."),
                            prompt);
    note->setWordWrap(true);
    note->setEnabled(false);   // secondary text
    auto *buttons = new QDialogButtonBox(QDialogButtonBox::Save | QDialogButtonBox::Cancel, prompt);
    layout->addWidget(label);
    layout->addWidget(edit);
    layout->addWidget(note);
    layout->addWidget(buttons);

    // Select the part before the extension, ready to be typed over.
    const int dot = proposed.lastIndexOf(u'.');
    edit->setSelection(0, dot > 0 ? dot : proposed.size());
    edit->setFocus();

    QPushButton *save = buttons->button(QDialogButtonBox::Save);
    const auto validate = [edit, save] { save->setEnabled(!safeFileName(edit->text()).isEmpty()); };
    QObject::connect(edit, &QLineEdit::textChanged, prompt, validate);
    validate();

    QObject::connect(buttons, &QDialogButtonBox::accepted, prompt, &QDialog::accept);
    QObject::connect(buttons, &QDialogButtonBox::rejected, prompt, &QDialog::reject);

    // exec() shows the prompt but, in Firefox, may leave keyboard focus where
    // it was: activate it once it is on screen.
    QTimer::singleShot(0, prompt, [prompt, edit] {
        prompt->raise();
        prompt->activateWindow();
        edit->setFocus();
    });
    if (prompt->exec() != QDialog::Accepted)
        return {};
    const QString name = safeFileName(edit->text());
    return name.isEmpty() ? QString() : QDir(dir).filePath(name);
}

class SaveNameFilter : public QObject
{
public:
    using QObject::QObject;

protected:
    bool eventFilter(QObject *watched, QEvent *event) override
    {
        if (event->type() != QEvent::Show)
            return false;
        auto *dlg = qobject_cast<QFileDialog *>(watched);
        if (!dlg || dlg->property(kHandledProperty).toBool())
            return false;
        // File > Open from browser storage (upstream's slotFileOpen) starts in
        // the bare home directory, which only holds QucsWorkspace: start in
        // QucsWorkspace, where the documents are.
        if (dlg->acceptMode() == QFileDialog::AcceptOpen && dlg->windowTitle() == kOpenTitle) {
            dlg->setProperty(kHandledProperty, true);
            if (QDir::cleanPath(dlg->directory().absolutePath()) == QDir::cleanPath(QDir::homePath()))
                dlg->setDirectory(workspaceDir());
            return false;
        }
        if (dlg->acceptMode() != QFileDialog::AcceptSave || dlg->windowTitle() != kSaveAsTitle)
            return false;
        dlg->setProperty(kHandledProperty, true);
        // The Show event comes before the window is put on screen: keep it
        // off screen, so it never shows nor takes keyboard focus. Ask for the
        // name now, before its exec() starts (a modal prompt nested here, like
        // the questions QFileDialog itself asks), then end that exec() with
        // the answer as soon as it runs.
        dlg->setAttribute(Qt::WA_DontShowOnScreen, true);
        const QString path = askName(dlg);
        QPointer<QFileDialog> fd(dlg);
        QTimer::singleShot(0, dlg, [fd, path] {
            if (!fd)
                return;
            auto *dialog = static_cast<QDialog *>(fd.data());
            if (path.isEmpty()) {
                dialog->done(QDialog::Rejected);
                return;
            }
            // Upstream adds the extension when it is missing and asks before
            // overwriting an existing file: do not let the file dialog ask too.
            fd->setOption(QFileDialog::DontConfirmOverwrite, true);
            fd->selectFile(path);
            dialog->done(QDialog::Accepted);
        });
        return false;
    }
};

} // namespace

void installSaveNamePrompt(QMainWindow *w)
{
    if (!w || w->property("qucsweb_save_name_installed").toBool())
        return;
    w->setProperty("qucsweb_save_name_installed", true);
    qApp->installEventFilter(new SaveNameFilter(qApp));
}

} // namespace qucsweb

#else

namespace qucsweb {
void installSaveNamePrompt(QMainWindow *) {}
} // namespace qucsweb

#endif
