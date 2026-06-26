import { BrowserRouter as Router, Routes, Route } from "react-router";
import { ScrollToTop } from "./components/common/ScrollToTop";
import ProtectedRoute from "./components/common/ProtectedRoute";
import AppLayout from "./layout/AppLayout";

// Auth pages
import SignIn from "./pages/AuthPages/SignIn";
import SignUp from "./pages/AuthPages/SignUp";

// Dashboard
import Home from "./pages/Dashboard/Home";

// Students
import StudentsPage from "./pages/Students/StudentsPage";
import ImportPage from "./pages/Students/ImportPage";

// Batches
import BatchesPage from "./pages/Batches/BatchesPage";

// Templates
import TemplatesPage from "./pages/Templates/TemplatesPage";

// Broadcasts
import BroadcastsPage from "./pages/Broadcasts/BroadcastsPage";
import CreateBroadcastPage from "./pages/Broadcasts/CreateBroadcastPage";

// WhatsApp
import QRPage from "./pages/WhatsApp/QRPage";

// Conversations (inbox + direct reply)
import ConversationsPage from "./pages/Conversations/ConversationsPage";

// Message History
import MessageHistoryPage from "./pages/MessageHistory/MessageHistoryPage";

// Fallback
import NotFound from "./pages/OtherPage/NotFound";

export default function App() {
  return (
    <Router>
      <ScrollToTop />
      <Routes>
        {/* Auth routes — no layout, no protection */}
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />

        {/* Protected routes — wrapped in AppLayout */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index path="/" element={<Home />} />
          <Route path="/students" element={<StudentsPage />} />
          <Route path="/students/import" element={<ImportPage />} />
          <Route path="/batches" element={<BatchesPage />} />
          <Route path="/templates" element={<TemplatesPage />} />
          <Route path="/broadcasts" element={<BroadcastsPage />} />
          <Route path="/broadcasts/create" element={<CreateBroadcastPage />} />
          <Route path="/whatsapp" element={<QRPage />} />
          <Route path="/conversations" element={<ConversationsPage />} />
          <Route path="/message-history" element={<MessageHistoryPage />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}
