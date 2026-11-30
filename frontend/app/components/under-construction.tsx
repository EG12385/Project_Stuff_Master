import { Construction } from "lucide-react";

export const UnderConstruction = ({ title }: { title: string }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-3">
      <Construction className="size-10 text-muted-foreground" />
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-muted-foreground max-w-md">
        This section is under construction. It will be built out in a coming
        phase of rebuild: SLiM v2.
      </p>
    </div>
  );
};
