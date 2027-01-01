import { Route, Routes } from "react-router";
import { Providers } from "./providers";
import { BottomTabs, Nav } from "./components/Nav";
import { VoteBar } from "./features/home/VoteBar";
import { HomePage } from "./pages/Home";
import { NominatePage } from "./pages/Nominate";
import { NewRoundPage } from "./pages/NewRound";
import { RoundPage } from "./pages/Round";
import { HistoryPage } from "./pages/History";
import { WhoPage } from "./pages/Who";
import { ExplorePage } from "./pages/Explore";

export function App() {
  return (
    <Providers>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-safe pt-6">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/nominate" element={<NominatePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/rounds/new" element={<NewRoundPage />} />
          <Route path="/rounds/:id" element={<RoundPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/who" element={<WhoPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>
      <VoteBar />
      <BottomTabs />
    </Providers>
  );
}
