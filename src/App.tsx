import { BrowserRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { TooltipRoot } from "./components/ui";
import { DataProvider } from "./lib/data";
import Home from "./pages/Home";
import Leaderboard from "./pages/Leaderboard";
import Punters from "./pages/Punters";
import Stories from "./pages/Stories";
import Skill from "./pages/Skill";
import Value from "./pages/Value";
import Metric from "./pages/Metric";
import Validation from "./pages/Validation";
import About from "./pages/About";
import NotFound from "./pages/NotFound";

const App = () => (
  <TooltipRoot>
    <BrowserRouter>
      <DataProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/punters" element={<Punters />} />
            <Route path="/punters/:pid" element={<Punters />} />
            <Route path="/stories" element={<Stories />} />
            <Route path="/skill" element={<Skill />} />
            <Route path="/value" element={<Value />} />
            <Route path="/metric" element={<Metric />} />
            <Route path="/validation" element={<Validation />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </DataProvider>
    </BrowserRouter>
  </TooltipRoot>
);

export default App;
