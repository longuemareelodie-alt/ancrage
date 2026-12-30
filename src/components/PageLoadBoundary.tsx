import { Component, type ReactNode } from "react";
export default class PageLoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div role="alert" className="mx-auto max-w-md px-5 py-12 text-center">
      <p>Cette page n'a pas pu s'ouvrir. Vérifie ta connexion.</p>
      <p className="mt-2 text-sm text-muted-foreground">Avant de recharger, vérifie que tu n'as pas de texte non enregistré sur une autre page.</p>
      <button onClick={() => window.location.reload()} className="mt-4 min-h-11 rounded-full bg-primary px-5 font-semibold text-primary-foreground">Recharger la page</button>
    </div>;
    return this.props.children;
  }
}
