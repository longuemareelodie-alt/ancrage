import { Link } from "react-router-dom";
import { ArrowLeft, Flower2 } from "lucide-react";
import PortraitFacts from "@/components/portrait/PortraitFacts";

const PortraitTransformation = () => (
  <div className="min-h-screen bg-background pb-16">
    <div className="mx-auto max-w-2xl px-5 py-6">
      <Link
        to="/moi"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Moi
      </Link>

      <div className="mt-5 text-center space-y-2">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Flower2 className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">Mon portrait</h1>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Il évolue avec tes notes. Tu peux corriger ou masquer chaque information. Ton journal privé
          n'est pas lu.
        </p>
      </div>

      <div className="mt-6">
        <PortraitFacts />
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Tes pages, tes victoires et tes anciennes relectures sont dans{" "}
        <Link to="/livre-reconstruction" className="font-medium text-foreground underline underline-offset-4">
          ton Livre de reconstruction
        </Link>
        .
      </p>
    </div>
  </div>
);

export default PortraitTransformation;
