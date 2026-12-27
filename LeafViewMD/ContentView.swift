import SwiftUI

struct ContentView: View {
    let markdown: String

    var body: some View {
        MarkdownWebView(markdown: markdown)
            .frame(minWidth: 480, minHeight: 360)
    }
}

#Preview {
    ContentView(markdown: "# LeafViewMD\n\n**Markdown** のプレビューです。")
}
