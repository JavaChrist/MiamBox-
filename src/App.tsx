import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AccountScreen } from "@/features/account/AccountScreen";
import { AuthScreen } from "@/features/auth/AuthScreen";
import { VerifyEmail } from "@/features/auth/VerifyEmail";
import { FamilyScreen } from "@/features/family/FamilyScreen";
import { FridgeScreen } from "@/features/fridge/FridgeScreen";
import { ImportScreen } from "@/features/import/ImportScreen";
import { MenuScreen } from "@/features/menu/MenuScreen";
import { PlannerScreen } from "@/features/planner/PlannerScreen";
import { Cover } from "@/features/book/Cover";
import { Book } from "@/features/book/Book";
import { SectionManager } from "@/features/book/SectionManager";
import { RecipeDetail } from "@/features/recipes/RecipeDetail";
import { RecipeForm } from "@/features/recipes/RecipeForm";
import { SetupScreen } from "@/features/setup/SetupScreen";
import { ShoppingScreen } from "@/features/shopping/ShoppingScreen";
import { AuthProvider, needsEmailVerification, useAuth } from "@/services/auth";
import { FamilyProvider } from "@/services/family";
import { LibraryProvider } from "@/services/library";
import { PlansProvider } from "@/services/plans";
import { Layout } from "@/ui/Layout";
import { ModalProvider } from "@/ui/modal/ModalProvider";
import { ThemeProvider } from "@/ui/ThemeProvider";
import { UpdatePrompt } from "@/ui/UpdatePrompt";

function Gate() {
  const { ready, configured, user } = useAuth();
  if (!ready) {
    return (
      <main className="grid min-h-dvh place-items-center px-4">
        <p className="text-ink-soft">Chargement…</p>
      </main>
    );
  }
  if (!configured) return <SetupScreen />;
  if (!user) return <AuthScreen />;
  if (needsEmailVerification(user)) return <VerifyEmail />;
  return (
    <LibraryProvider>
      <FamilyProvider>
        <PlansProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Cover />} />
              <Route path="livre/:sectionId?" element={<Book />} />
              <Route path="sections" element={<SectionManager />} />
              <Route path="recettes" element={<Navigate to="/livre" replace />} />
              <Route path="recettes/nouvelle" element={<RecipeForm />} />
              <Route path="recettes/:id" element={<RecipeDetail />} />
              <Route path="recettes/:id/modifier" element={<RecipeForm />} />
              <Route path="categories" element={<Navigate to="/sections" replace />} />
              <Route path="importer" element={<ImportScreen />} />
              <Route path="frigo" element={<FridgeScreen />} />
              <Route path="menu" element={<MenuScreen />} />
              <Route path="planning" element={<PlannerScreen />} />
              <Route path="courses" element={<ShoppingScreen />} />
              <Route path="famille" element={<FamilyScreen />} />
              <Route path="compte" element={<AccountScreen />} />
              <Route path="*" element={<Navigate to="/recettes" replace />} />
            </Route>
          </Routes>
        </PlansProvider>
      </FamilyProvider>
    </LibraryProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ModalProvider>
          <AuthProvider>
            <Gate />
            <UpdatePrompt />
          </AuthProvider>
        </ModalProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
