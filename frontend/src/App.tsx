import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Suspense, lazy, useEffect } from "react";
import { SiteProvider } from "./context/SiteContext";
import { SiteLayout } from "./components/SiteLayout";
import { HomePage } from "./pages/HomePage";
import { AboutPage } from "./pages/AboutPage";
import { VenuePage } from "./pages/VenuePage";
import { GalleryPage } from "./pages/GalleryPage";
import { EventsPage } from "./pages/EventsPage";
import { EventPage } from "./pages/EventPage";
import { ContactPage } from "./pages/ContactPage";
import { NotFoundPage } from "./pages/NotFoundPage";

const AdminRoutes = lazy(() => import("./pages/admin/AdminRoutes").then((m) => ({ default: m.AdminRoutes })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <SiteProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Suspense
          fallback={
            <div className="grid min-h-screen place-items-center bg-ivory">
              <p className="font-serif text-3xl text-maroon">Pandurang Lawns</p>
            </div>
          }
        >
          <Routes>
            <Route path="/admin/*" element={<AdminRoutes />} />
            <Route element={<SiteLayout />}>
              <Route index element={<HomePage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="venue" element={<VenuePage />} />
              <Route path="gallery" element={<GalleryPage />} />
              <Route path="events" element={<EventsPage />} />
              <Route path="events/:slug" element={<EventPage />} />
              <Route path="contact" element={<ContactPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </SiteProvider>
  );
}
