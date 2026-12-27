import SwiftUI
import UniformTypeIdentifiers

extension UTType {
    nonisolated static let markdown = UTType(importedAs: "net.daringfireball.markdown")
}

/// 読み取り専用の Markdown ファイル（UTF-8）。
nonisolated struct MarkdownDocument: FileDocument {
    static let readableContentTypes: [UTType] = [.markdown]

    let text: String

    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents,
              let text = String(data: data, encoding: .utf8) else {
            throw CocoaError(.fileReadInapplicableStringEncoding)
        }
        self.text = text
    }

    /// FileDocument に必須のメソッド。閲覧専用なので、アプリから保存されることはない。
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: Data(text.utf8))
    }
}
