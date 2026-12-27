import AppKit
import Observation
import UniformTypeIdentifiers

/// 追加された自作 CSS を、アプリ専用のフォルダで管理する。
@Observable
final class ThemeStore {
    struct Theme: Identifiable {
        let name: String
        let css: String

        var id: String { name }
    }

    /// 選択中のテーマ名を保存するキー。空文字は GitHub 風テーマだけを使うことを表す。
    static let selectionKey = "theme"

    private(set) var themes: [Theme] = []
    /// Marp のスライド用の CSS。文書の先頭の `theme:` で選ぶので、メニューには並べない。
    private(set) var marpThemes: [String] = []

    private let folder = URL.applicationSupportDirectory.appending(path: "Themes", directoryHint: .isDirectory)

    init() {
        reload()
        // テーマフォルダで編集や削除をしてから戻ってきたときに反映する。
        NotificationCenter.default.addObserver(
            forName: NSApplication.didBecomeActiveNotification, object: nil, queue: .main
        ) { [weak self] _ in
            MainActor.assumeIsolated { self?.reload() }
        }
    }

    func css(named name: String) -> String {
        themes.first { $0.name == name }?.css ?? ""
    }

    /// CSS を選んでもらい、コピーを保存する。同じ名前のものは置き換える。
    /// メニューで選べるテーマを追加したときは、その名前を返す。
    func addFromPanel() -> String? {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [UTType(filenameExtension: "css")].compactMap(\.self)
        panel.message = "テーマとして追加する CSS ファイルを選んでください。"
        panel.prompt = "追加"
        guard panel.runModal() == .OK, let source = panel.url else { return nil }
        do {
            let css = try String(contentsOf: source, encoding: .utf8)
            try createFolder()
            try css.write(to: folder.appending(path: source.lastPathComponent), atomically: true, encoding: .utf8)
            reload()
            if let name = Self.marpThemeName(in: css) {
                let alert = NSAlert()
                alert.messageText = "Marp のテーマ「\(name)」を追加しました。"
                alert.informativeText = "スライドの先頭の設定に theme: \(name) と書くと使えます。"
                alert.runModal()
                return nil
            }
            return source.deletingPathExtension().lastPathComponent
        } catch {
            NSAlert(error: error).runModal()
            return nil
        }
    }

    func openFolder() {
        do {
            try createFolder()
            NSWorkspace.shared.open(folder)
        } catch {
            NSAlert(error: error).runModal()
        }
    }

    private func createFolder() throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    private func reload() {
        let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
        let all = files
            .filter { $0.pathExtension.lowercased() == "css" }
            .compactMap { file -> Theme? in
                guard let css = try? String(contentsOf: file, encoding: .utf8) else { return nil }
                return Theme(name: file.deletingPathExtension().lastPathComponent, css: css)
            }
            .sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
        themes = all.filter { Self.marpThemeName(in: $0.css) == nil }
        marpThemes = all.map(\.css).filter { Self.marpThemeName(in: $0) != nil }
    }

    /// Marp のテーマなら、コメントの中の `@theme 名前` にある名前を返す。
    private static func marpThemeName(in css: String) -> String? {
        css.firstMatch(of: #/(?s)/\*(?:(?!\*/).)*?@theme\s+([\w-]+)/#).map { String($0.1) }
    }
}
