import SwiftUI
import WebKit

/// 同梱した HTML と markdown-it で Markdown を描画するビュー。
struct MarkdownWebView: NSViewRepresentable {
    let markdown: String

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeNSView(context: Context) -> WKWebView {
        let webView = WKWebView()
        webView.navigationDelegate = context.coordinator
        guard let page = Bundle.main.url(forResource: "viewer", withExtension: "html") else {
            fatalError("viewer.html がアプリに含まれていません")
        }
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

        /// リンクはビューアー内で開かず、既定のブラウザに渡す。
        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void
        ) {
            guard navigationAction.navigationType == .linkActivated,
                  let url = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }
            // ページ内リンク（#見出し）は file URL のまま届くので、そのまま許可する。
            if url.isFileURL, url.fragment != nil, url.path == webView.url?.path {
                decisionHandler(.allow)
                return
            }
            if ["http", "https", "mailto"].contains(url.scheme?.lowercased() ?? "") {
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
            }
        }
    }
}
