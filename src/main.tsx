import ReactDOM from "react-dom/client";
import App from "./App";
import { Overlay } from "./components/Overlay";
import "@fontsource-variable/noto-sans-kr";
import "@fontsource-variable/noto-serif-kr";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  location.hash === "#overlay" ? <Overlay /> : <App />,
);

if (navigator.platform.includes("Mac")) document.body.classList.add("mac");
