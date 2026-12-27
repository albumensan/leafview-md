import Foundation

/// 開いている Markdown ファイルの保存を見張る。
enum FileWatcher {
    /// ファイルが変わるたびに、読み直した内容を渡す。呼び出し元のタスクが終わるまで続ける。
    static func watch(_ file: URL, onChange: (String) -> Void) async {
        while !Task.isCancelled {
            let descriptor = open(file.path, O_EVTONLY)
            if descriptor >= 0 {
                await watchUntilReplaced(file, descriptor: descriptor, onChange: onChange)
            }
            // 多くのエディタは、保存のたびにファイルを新しいものへ置き換える。
            // 置き換えの途中でまだファイルがないこともあるので、少し待って開き直す。
            try? await Task.sleep(for: .milliseconds(200))
        }
    }

    private static func watchUntilReplaced(
        _ file: URL, descriptor: Int32, onChange: (String) -> Void
    ) async {
        // 続けて届いた変更は 1 回にまとめる。
        let (changes, continuation) = AsyncStream.makeStream(of: Void.self, bufferingPolicy: .bufferingNewest(1))
        let source = DispatchSource.makeFileSystemObjectSource(
            fileDescriptor: descriptor, eventMask: [.write, .extend, .delete, .rename], queue: .main
        )
        source.setEventHandler {
            continuation.yield()
            if !source.data.isDisjoint(with: [.delete, .rename]) {
                continuation.finish()
            }
        }
        source.setCancelHandler { close(descriptor) }
        source.activate()
        defer { source.cancel() }

        // 見張り始める前に保存された内容も拾えるように、最初に一度読む。
        continuation.yield()
        for await _ in changes {
            // 書き込みの途中を読まないように、少し待つ。
            try? await Task.sleep(for: .milliseconds(100))
            let text = await read(file)
            guard !Task.isCancelled else { return }
            if let text { onChange(text) }
        }
    }

    /// 読めないときは nil を返し、直前の表示を残す。
    @concurrent
    private nonisolated static func read(_ file: URL) async -> String? {
        guard let data = try? Data(contentsOf: file) else { return nil }
        return String(data: data, encoding: .utf8)
    }
}
