import AppKit
import QuickLookUI
import SwiftUI

/// Finder でスペースキーを押したときのプレビュー。アプリ本体と同じビューで描画する。
final class PreviewController: NSViewController, QLPreviewingController {
    private var content: NSView?
    private var hasAppeared = false

    override func loadView() {
        // preferredContentSize を使うと、その大きさに固定されることがある。
        view = NSView(frame: NSRect(x: 0, y: 0, width: 800, height: 900))
    }

    override func viewDidAppear() {
        super.viewDidAppear()
        hasAppeared = true
        showContent()
    }

    func preparePreviewOfFile(at url: URL) async throws {
        let markdown = try String(contentsOf: url, encoding: .utf8)
        let content = NSHostingView(rootView: MarkdownWebView(
            markdown: markdown,
            css: SharedTheme.css,
            plantUMLTheme: SharedTheme.plantUMLTheme,
            marpThemes: SharedTheme.marpThemes,
            // 選んでスペースキーを押しただけで、外部のサーバーに通信しないようにする。
            allowsWebImages: false
        ))
        // 中身の大きさではなく、プレビューの大きさに合わせる。
        content.sizingOptions = []
        content.autoresizingMask = [.width, .height]
        self.content = content
        showContent()
    }

    /// 画面に出る前に描画すると、真っ白のままになることがあるため、出てから載せる。
    private func showContent() {
        guard hasAppeared, let content else { return }
        content.frame = view.bounds
        view.subviews = [content]
    }
}
