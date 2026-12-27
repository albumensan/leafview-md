import SwiftUI

@main
struct LeafViewMDApp: App {
    var body: some Scene {
        DocumentGroup(viewing: MarkdownDocument.self) { file in
            ContentView(markdown: file.document.text)
        }
        .defaultSize(width: 900, height: 700)
    }
}
