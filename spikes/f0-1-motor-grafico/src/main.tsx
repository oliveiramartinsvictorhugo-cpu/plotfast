import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

// StrictMode fica DESLIGADO neste spike: o monta/desmonta duplo em dev destaca
// (transfere) os ArrayBuffer das curvas na primeira instância do decimador,
// deixando a segunda sem dados. Para um protótipo de medição, a montagem única
// reflete melhor o comportamento de produção. (Em produção, cada montagem
// recebe seus próprios buffers.)
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<App />);
