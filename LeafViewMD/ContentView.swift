import SwiftUI

struct ContentView: View {
    let markdown: String
    var fileURL: URL?

    @Environment(ThemeStore.self) private var themes
    @Environment(FolderAccess.self) private var folderAccess
    @AppStorage(ThemeStore.selectionKey) private var theme = ""
    @AppStorage(PlantUMLThemeMenu.selectionKey) private var plantUMLTheme = ""
    @State private var deniedImage: URL?
    /// 開いたあとに保存された、最新の内容。
    @State private var savedMarkdown: String?

    private var css: String { themes.css(named: theme) }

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
                css: css,
                plantUMLTheme: plantUMLTheme,
                marpThemes: themes.marpThemes,
                folder: fileURL?.deletingLastPathComponent(),
                revision: folderAccess.revision,
                onImageDenied: { deniedImage = $0 }
            )
        }
        .frame(minWidth: 480, minHeight: 360)
        .onChange(of: css, initial: true) { SharedTheme.css = css }
        .onChange(of: themes.marpThemes, initial: true) { SharedTheme.marpThemes = themes.marpThemes }
        .onChange(of: plantUMLTheme, initial: true) { SharedTheme.plantUMLTheme = plantUMLTheme }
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
