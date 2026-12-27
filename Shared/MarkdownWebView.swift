import SwiftUI
import WebKit

/// 同梱した HTML と markdown-it で Markdown を描画するビュー。
struct MarkdownWebView: NSViewRepresentable {
    let markdown: String
    /// GitHub 風テーマに重ねる自作 CSS。
    var css = ""
    /// 相対パスの画像を探すフォルダ。
    var folder: URL?
    /// 値が変わると描画し直す。フォルダの読み取りが許可されたときに使う。
    var revision = 0
    /// 画像の読み取りが許可されていないときに、その画像の場所を渡して呼ばれる。
    var onImageDenied: (URL) -> Void = { _ in }

    private static let page: URL = {
        guard let url = Bundle.main.url(forResource: "viewer", withExtension: "html") else {
            fatalError("viewer.html がアプリに含まれていません")
        }
        return url
    }()

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeNSView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(context.coordinator.imageLoader, forURLScheme: LocalImageLoader.scheme)
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        // ピンチイン・アウトで拡大・縮小できるようにする。
        webView.allowsMagnification = true
        // 読み込み中の白い画面がダークで光って見えるのを防ぐため、描画が済むまで隠す。
        webView.alphaValue = 0
        let page = Self.page
        webView.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        return webView
    }

    func updateNSView(_ webView: WKWebView, context: Context) {
        let imageLoader = context.coordinator.imageLoader
        imageLoader.folder = folder
        imageLoader.onDenied = onImageDenied
        context.coordinator.show(markdown, css: css, revision: revision, in: webView)
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        let imageLoader = LocalImageLoader()
        private var markdown = ""
        private var css = ""
        private var revision = 0
        private var isPageReady = false

        func show(_ markdown: String, css: String, revision: Int, in webView: WKWebView) {
            let cssChanged = css != self.css
            let markdownChanged = markdown != self.markdown
            let revisionChanged = revision != self.revision
            self.css = css
            self.markdown = markdown
            self.revision = revision
            // 読み込み中に届いた内容は、didFinish でまとめて反映する。
            guard isPageReady else { return }
            if cssChanged {
                applyStyle(in: webView)
            }
            if markdownChanged || revisionChanged {
                render(in: webView, replacingAll: revisionChanged)
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            isPageReady = true
            applyStyle(in: webView)
            render(in: webView, replacingAll: true)
        }

        /// 表示するのは同梱の viewer.html だけ。Web リンクは既定のブラウザに渡し、ほかの移動は止める。
        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.cancel)
                return
            }
            // ページ内リンク（#見出し）も viewer.html への移動として届く。
            if url.isFileURL, url.path == MarkdownWebView.page.path {
                decisionHandler(.allow)
                return
            }
            if navigationAction.navigationType == .linkActivated,
               ["http", "https", "mailto"].contains(url.scheme?.lowercased() ?? "") {
                NSWorkspace.shared.open(url)
            }
            decisionHandler(.cancel)
        }

        private func applyStyle(in webView: WKWebView) {
            webView.callAsyncJavaScript("setUserStyle(css)", arguments: ["css": css], in: nil, in: .page)
        }

        /// replacingAll が false なら、変わった部分だけを差し替える。
        private func render(in webView: WKWebView, replacingAll: Bool) {
            webView.callAsyncJavaScript(
                "renderMarkdown(source, replacingAll)",
                arguments: ["source": markdown, "replacingAll": replacingAll],
                in: nil,
                in: .page
            ) { result in
                if case .failure(let error) = result {
                    print("Markdown の描画に失敗しました: \(error)")
                }
                webView.alphaValue = 1
            }
        }
    }
}

extension WKWebView {
    /// 画面の中央に見えている場所を保ったまま、表示倍率を 100% に戻す。
    func resetZoom() {
        // 中央の点をそのまま渡すと、2 倍のとき以外は表示がずれる。Mac での実測に合わせて補正する。
        let factor = magnification - 1
        setMagnification(1, centeredAt: CGPoint(x: bounds.midX * factor, y: bounds.midY * factor))
    }
}
