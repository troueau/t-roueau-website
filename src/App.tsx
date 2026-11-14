import { LanguageProvider } from "./contexts/LanguageProvider";
import Home from "./pages/Home";

if (location.pathname !== "/") history.replaceState(null, "", "/");

const App = () => (
  <LanguageProvider>
    <Home />
  </LanguageProvider>
);

export default App;
