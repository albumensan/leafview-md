import SwiftUI

/// 表示メニューの「テーマ」。
struct ThemeMenu: View {
    let themes: ThemeStore
    @AppStorage(ThemeStore.selectionKey) private var selection = ""

    var body: some View {
        Menu("テーマ") {
            Picker("テーマ", selection: $selection) {
                Text("GitHub").tag("")
                ForEach(themes.themes) { theme in
                    Text(theme.name).tag(theme.name)
                }
            }
            .pickerStyle(.inline)
            .labelsHidden()

            Divider()

            Button("CSS を追加…") {
                if let name = themes.addFromPanel() {
                    selection = name
                }
            }
            Button("テーマフォルダを開く") {
                themes.openFolder()
            }
        }
    }
}
