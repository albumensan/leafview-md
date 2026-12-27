import SwiftUI
import WebKit

/// 同梱した HTML と markdown-it で Markdown を描画するビュー。
struct MarkdownWebView: NSViewRepresentable {
    let markdown: String
    /// GitHub 風テーマに重ねる自作 CSS。
    var css = ""
    /// PlantUML の図に使う、同梱のテーマの名前。空なら外観に合わせた配色で描く。
    var plantUMLTheme = ""
    /// Marp のスライドで使える、自作テーマの CSS。
    var marpThemes: [String] = []
    /// 相対パスの画像を探すフォルダ。
    var folder: URL?
    /// 値が変わると描画し直す。フォルダの読み取りが許可されたときに使う。
    var revision = 0
    /// false なら Web 上の画像を読み込まない。
    var allowsWebImages = true
    /// 画像の読み取りが許可されていないときに、その画像の場所を渡して呼ばれる。
    var onImageDenied: (URL) -> Void = { _ in }

    private static let page: URL = {
        guard let url = Bundle.main.url(forResource: "viewer", withExtension: "html") else {
            fatalError("viewer.html がアプリに含まれていません")
        }
        return url
    }()

    /// viewer.html の CSP に重ねて、画像を手元のものだけに絞る。
    private static let webImageBlocker = WKUserScript(
        source: """
        const policy = document.createElement("meta");
        policy.httpEquiv = "Content-Security-Policy";
        policy.content = "img-src file: data: leaf-image:";
        document.head.append(policy);
        """,
        injectionTime: .atDocumentEnd,
        forMainFrameOnly: true
    )

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeNSView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(context.coordinator.imageLoader, forURLScheme: LocalImageLoader.scheme)
        if !allowsWebImages {
            configuration.userContentController.addUserScript(Self.webImageBlocker)
        }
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
        context.coordinator.show(
            markdown, css: css, plantUMLTheme: plantUMLTheme, marpThemes: marpThemes, revision: revision, in: webView
        )
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        let imageLoader = LocalImageLoader()
        private var markdown = ""
        private var css = ""
        private var plantUMLTheme = ""
        private var marpThemes: [String] = []
        private var revision = 0
        private var isPageReady = false

        func show(
            _ markdown: String, css: String, plantUMLTheme: String, marpThemes: [String], revision: Int,
            in webView: WKWebView
        ) {
            let cssChanged = css != self.css
            let plantUMLThemeChanged = plantUMLTheme != self.plantUMLTheme
            let marpThemesChanged = marpThemes != self.marpThemes
            let markdownChanged = markdown != self.markdown
            let revisionChanged = revision != self.revision
            self.css = css
            self.plantUMLTheme = plantUMLTheme
            self.marpThemes = marpThemes
            self.markdown = markdown
            self.revision = revision
            // 読み込み中に届いた内容は、didFinish でまとめて反映する。
            guard isPageReady else { return }
            if cssChanged {
                applyStyle(in: webView)
            }
            if plantUMLThemeChanged {
                applyPlantUMLTheme(in: webView)
            }
            if marpThemesChanged {
                applyMarpThemes(in: webView)
            }
            if markdownChanged || revisionChanged {
                render(in: webView, replacingAll: revisionChanged)
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            isPageReady = true
            applyStyle(in: webView)
            applyPlantUMLTheme(in: webView)
            applyMarpThemes(in: webView)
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

        private func applyPlantUMLTheme(in webView: WKWebView) {
            webView.callAsyncJavaScript(
                "setPlantUMLTheme(name)", arguments: ["name": plantUMLTheme], in: nil, in: .page
            )
        }

        private func applyMarpThemes(in webView: WKWebView) {
            webView.callAsyncJavaScript(
                "setMarpThemes(themes)", arguments: ["themes": marpThemes], in: nil, in: .page
            )
        }

        /// replacingAll が false なら、変わった部分だけを差し替える。
        private func render(in webView: WKWebView, replacingAll: Bool) {
            webView.callAsyncJavaScript(
                "await renderMarkdown(source, replacingAll)",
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
