type Props = { isLoading: boolean; isError: boolean; onRetry: () => void };

/** Chargement ou échec de la lecture des fiches LSF. */
const LsfLoadState = ({ isLoading, isError, onRetry }: Props) => {
  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement des signes…</p>;
  if (!isError) return null;
  return (
    <p className="text-sm text-muted-foreground">
      Les signes n'ont pas pu être chargés.{" "}
      <button type="button" onClick={onRetry} className="font-medium underline">
        Réessayer
      </button>
    </p>
  );
};

export default LsfLoadState;
