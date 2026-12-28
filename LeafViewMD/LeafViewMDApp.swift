import SwiftUI

@main
struct LeafViewMDApp: App {
    @NSApplicationDelegateAdaptor private var appDelegate: AppDelegate

    @State private var themes = ThemeStore()
    @State private var folderAccess = FolderAccess()

    var body: some Scene {
        DocumentGroup(viewing: MarkdownDocument.self) { file in
            ContentView(markdown: file.document.text, fileURL: file.fileURL)
                .environment(themes)
                .environment(folderAccess)
        }
        .defaultSize(width: 900, height: 700)
        .commands {
            CommandGroup(before: .toolbar) {
                AppearancePicker()
                ThemeMenu(themes: themes)
                PlantUMLThemeMenu()
                Divider()
                ZoomButtons()
                Divider()
            }
        }
    }
}

private final class AppDelegate: NSObject, NSApplicationDelegate {
    /// 保存されている外観を、最初のウィンドウが開く前に反映する。
    func applicationWillFinishLaunching(_ notification: Notification) {
        let saved = UserDefaults.standard.string(forKey: Appearance.storageKey)
        saved.flatMap(Appearance.init)?.apply()
        PlantUMLThemeMenu.resetMissingSelection()
        Zoom.handleZoomInKey()
    }
}

private struct AppearancePicker: View {
    @AppStorage(Appearance.storageKey) private var appearance = Appearance.system

    var body: some View {
        Picker("外観", selection: $appearance) {
            ForEach(Appearance.allCases) { Text($0.title) }
        }
        .onChange(of: appearance) { _, newValue in
            newValue.apply()
        }
    }
}
