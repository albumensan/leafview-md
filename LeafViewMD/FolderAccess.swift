import AppKit
import Observation

/// 画像を読むためにユーザーが許可したフォルダを覚えておく。
@Observable
final class FolderAccess {
    /// 許可が増えるたびに変わる。描画し直すきっかけに使う。
    private(set) var revision = 0

    private static let storageKey = "folderBookmarks"

    init() {
        let saved = UserDefaults.standard.array(forKey: Self.storageKey) as? [Data] ?? []
        for bookmark in saved {
            var isStale = false
            let folder = try? URL(
                resolvingBookmarkData: bookmark, options: .withSecurityScope, bookmarkDataIsStale: &isStale
            )
            // 許可はアプリの起動中ずっと使うので、stop は呼ばない。
            _ = folder?.startAccessingSecurityScopedResource()
        }
    }

    /// 文書のフォルダと画像の両方を含むフォルダを示して、読み取りの許可を求める。許可されたら true を返す。
    func request(document: URL, image: URL) -> Bool {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.directoryURL = Self.commonFolder(document: document, image: image)
        panel.message = "画像を表示するために、読み取りを許可するフォルダを選んでください。"
        panel.prompt = "許可"
        guard panel.runModal() == .OK, let folder = panel.url else { return false }
        do {
            let bookmark = try folder.bookmarkData(options: [.withSecurityScope, .securityScopeAllowOnlyReadAccess])
            let saved = UserDefaults.standard.array(forKey: Self.storageKey) as? [Data] ?? []
            UserDefaults.standard.set(saved + [bookmark], forKey: Self.storageKey)
        } catch {
            // 今回の起動中は読めるので、保存できなかったことだけを伝える。
            NSAlert(error: error).runModal()
        }
        revision += 1
        return true
    }

    private static func commonFolder(document: URL, image: URL) -> URL {
        var folder = document.deletingLastPathComponent().standardizedFileURL
        while folder.path != "/", !image.path.hasPrefix(folder.path + "/") {
            folder.deleteLastPathComponent()
        }
        return folder
    }
}
