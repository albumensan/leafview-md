import SwiftUI

struct ContentView: View {
    let markdown: String
    @Environment(ThemeStore.self) private var themes
    @AppStorage(ThemeStore.selectionKey) private var theme = ""

    var body: some View {
        MarkdownWebView(markdown: markdown, css: themes.css(named: theme))
            .frame(minWidth: 480, minHeight: 360)
    }
}

#Preview {
    ContentView(markdown: "# LeafViewMD\n\n**Markdown** のプレビューです。")
        .environment(ThemeStore())
}
