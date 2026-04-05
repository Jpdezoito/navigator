import { app, BrowserWindow } from "electron";
import { createMainWindow } from "./window/createMainWindow.js";
import { initializeDownloadsManager } from "./downloads/downloadsManager.js";
import { initializeAntivirusManager } from "./security/antivirusManager.js";
import { initializeWindowControlsIpc } from "./window/windowControlsManager.js";

app.setName("Meu Navegador");
app.setAppUserModelId("com.meunavegador.app");

function bootstrap() {
  initializeWindowControlsIpc();
  console.info("[bootstrap][main] Inicializando downloads manager...");
  initializeDownloadsManager();
  console.info("[bootstrap][main] Inicializando antivirus manager...");
  initializeAntivirusManager();
  console.info("[bootstrap][main] Criando janela principal...");
  createMainWindow();
}

app.whenReady().then(() => {
  bootstrap();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
