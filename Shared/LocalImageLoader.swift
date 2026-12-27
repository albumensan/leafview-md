import Foundation
import UniformTypeIdentifiers
import WebKit

/// `leaf-image://document/?path=…` を、文書のフォルダにある画像として読み込む。
final class LocalImageLoader: NSObject, WKURLSchemeHandler {
    static let scheme = "leaf-image"

    var folder: URL?
    var onDenied: (URL) -> Void = { _ in }

    /// 中止されたタスクに応答すると例外になるため、処理中のものを覚えておく。
    private var activeTasks: Set<ObjectIdentifier> = []

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let requestURL = task.request.url,
              let file = imageFile(for: requestURL),
              let type = UTType(filenameExtension: file.pathExtension),
              type.conforms(to: .image) else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }
        let id = ObjectIdentifier(task)
        activeTasks.insert(id)
        Task {
            let result = await Self.read(file)
            guard activeTasks.remove(id) != nil else { return }
            switch result {
            case .success(let data):
                task.didReceive(URLResponse(
                    url: requestURL,
                    mimeType: type.preferredMIMEType,
                    expectedContentLength: data.count,
                    textEncodingName: nil
                ))
                task.didReceive(data)
                task.didFinish()
            case .failure(let error):
                task.didFailWithError(error)
                if (error as? CocoaError)?.code == .fileReadNoPermission {
                    onDenied(file)
                }
            }
        }
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {
        activeTasks.remove(ObjectIdentifier(task))
    }

    private func imageFile(for url: URL) -> URL? {
        guard let folder,
              let path = URLComponents(url: url, resolvingAgainstBaseURL: false)?
                  .queryItems?.first(where: { $0.name == "path" })?.value,
              !path.isEmpty else { return nil }
        return URL(filePath: path, relativeTo: folder).standardizedFileURL
    }

    @concurrent
    private nonisolated static func read(_ file: URL) async -> Result<Data, any Error> {
        Result { try Data(contentsOf: file) }
    }
}
