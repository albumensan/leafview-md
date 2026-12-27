import SwiftUI

struct ContentView: View {
    let markdown: String
    var fileURL: URL?

    @Environment(ThemeStore.self) private var themes
    @Environment(FolderAccess.self) private var folderAccess
    @AppStorage(ThemeStore.selectionKey) private var theme = ""
    @State private var deniedImage: URL?
    /// 開いたあとに保存された、最新の内容。
    @State private var savedMarkdown: String?
    @State private var zoomResets = 0

    var body: some View {
        VStack(spacing: 0) {
            if let fileURL, let deniedImage {
                HStack {
                    Text("画像を表示するには、フォルダの読み取りの許可が必要です。")
                    Spacer()
                    Button("フォルダを許可…") {
                        if folderAccess.request(document: fileURL, image: deniedImage) {
                            self.deniedImage = nil
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
                .background(.bar)
                Divider()
            }
            MarkdownWebView(
                markdown: savedMarkdown ?? markdown,
                css: themes.css(named: theme),
                folder: fileURL?.deletingLastPathComponent(),
                revision: folderAccess.revision,
                zoomResets: zoomResets,
                onImageDenied: { deniedImage = $0 }
            )
        }
        .frame(minWidth: 480, minHeight: 360)
        .focusedSceneValue(\.resetZoom) { zoomResets += 1 }
        .task(id: fileURL) {
            guard let fileURL else { return }
            await FileWatcher.watch(fileURL) { savedMarkdown = $0 }
        }
    }
}

#Preview {
    ContentView(markdown: "# LeafViewMD\n\n**Markdown** のプレビューです。")
        .environment(ThemeStore())
        .environment(FolderAccess())
}
