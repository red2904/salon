import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";
import { CheckCircle2, XCircle, AlertTriangle, Info } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="top-right"
      expand={false}
      richColors={false}
      gap={8}
      toastOptions={{
        duration: 3500,
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-card group-[.toaster]:text-foreground group-[.toaster]:border group-[.toaster]:border-border/60 group-[.toaster]:shadow-elevated group-[.toaster]:rounded-xl group-[.toaster]:backdrop-blur-xl group-[.toaster]:px-4 group-[.toaster]:py-3",
          title: "group-[.toast]:font-heading group-[.toast]:text-sm group-[.toast]:font-semibold",
          description: "group-[.toast]:text-muted-foreground group-[.toast]:font-body group-[.toast]:text-xs",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:rounded-lg group-[.toast]:font-ui group-[.toast]:text-xs",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground group-[.toast]:rounded-lg group-[.toast]:font-ui group-[.toast]:text-xs",
          success: "group-[.toaster]:!border-emerald-500/20 group-[.toaster]:!bg-emerald-50 dark:group-[.toaster]:!bg-emerald-950/30",
          error: "group-[.toaster]:!border-destructive/20 group-[.toaster]:!bg-red-50 dark:group-[.toaster]:!bg-red-950/30",
          warning: "group-[.toaster]:!border-warning/20 group-[.toaster]:!bg-amber-50 dark:group-[.toaster]:!bg-amber-950/30",
          info: "group-[.toaster]:!border-sky-500/20 group-[.toaster]:!bg-sky-50 dark:group-[.toaster]:!bg-sky-950/30",
        },
      }}
      icons={{
        success: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
        error: <XCircle className="h-5 w-5 text-destructive" />,
        warning: <AlertTriangle className="h-5 w-5 text-warning" />,
        info: <Info className="h-5 w-5 text-sky-500" />,
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
