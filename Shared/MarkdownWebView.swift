import SwiftUI
import WebKit

/// 同梱した HTML と markdown-it で Markdown を描画するビュー。
struct MarkdownWebView: NSViewRepresentable {
    let markdown: String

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
        let webView = WKWebView()
        webView.navigationDelegate = context.coordinator
        // 読み込み中の白い画面がダークで光って見えるのを防ぐため、描画が済むまで隠す。
        webView.alphaValue = 0
        let page = Self.page
        webView.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        return webView
    }

    func updateNSView(_ webView: WKWebView, context: Context) {
        context.coordinator.show(markdown, in: webView)
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        private var markdown = ""
        private var isPageReady = false

        func show(_ markdown: String, in webView: WKWebView) {
            guard markdown != self.markdown else { return }
            self.markdown = markdown
            // 読み込み中に届いた内容は、didFinish でまとめて描画する。
            if isPageReady {
                render(in: webView)
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            isPageReady = true
            render(in: webView)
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

        private func render(in webView: WKWebView) {
            webView.callAsyncJavaScript(
                "renderMarkdown(source)",
                arguments: ["source": markdown],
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
