import AppKit
import Observation

/// 画像を読むためにユーザーが許可したフォルダを覚えておく。
@Observable
final class FolderAccess {
    /// 許可が増えるたびに変わる。描画し直すきっかけに使う。
    private(set) var revision = 0

    /// フォルダのパスをキーにしたブックマーク。同じフォルダを許可し直すと置き換わる。
    @ObservationIgnored private var bookmarks: [String: Data] {
        get { UserDefaults.standard.dictionary(forKey: "folderAccess") as? [String: Data] ?? [:] }
        set { UserDefaults.standard.set(newValue, forKey: "folderAccess") }
    }

    init() {
        for (path, bookmark) in bookmarks {
            var isStale = false
            // 外付けディスクが未接続のときなどは復元できない。次回に備えて残しておく。
            guard let folder = try? URL(
                resolvingBookmarkData: bookmark, options: .withSecurityScope, bookmarkDataIsStale: &isStale
            ) else { continue }
            // 許可はアプリの起動中ずっと使うので、stop は呼ばない。
            guard folder.startAccessingSecurityScopedResource(), isStale else { continue }
            if let renewed = try? Self.makeBookmark(for: folder) {
                bookmarks[path] = nil
                bookmarks[folder.path] = renewed
            }
        }
    }

    /// 必要なフォルダを示して、読み取りの許可を求める。許可されたら true を返す。
    func request(document: URL, image: URL) -> Bool {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.directoryURL = Self.suggestedFolder(document: document, image: image)
        panel.message = "画像を表示するために、読み取りを許可するフォルダを選んでください。"
        panel.prompt = "許可"
        guard panel.runModal() == .OK, let folder = panel.url else { return false }
        do {
            bookmarks[folder.path] = try Self.makeBookmark(for: folder)
        } catch {
            // 今回の起動中は読めるので、保存できなかったことだけを伝える。
            NSAlert(error: error).runModal()
        }
        revision += 1
        return true
    }

    private static func makeBookmark(for folder: URL) throws -> Data {
        try folder.bookmarkData(options: [.withSecurityScope, .securityScopeAllowOnlyReadAccess])
    }

    private static func suggestedFolder(document: URL, image: URL) -> URL {
        var folder = document.deletingLastPathComponent().standardizedFileURL
        while folder.path != "/", !image.path.hasPrefix(folder.path + "/") {
            folder.deleteLastPathComponent()
        }
        // ホームフォルダ（/Users/名前）より上は広すぎるので、画像のフォルダだけを示す。
        return folder.pathComponents.count > 3 ? folder : image.deletingLastPathComponent()
    }
}
