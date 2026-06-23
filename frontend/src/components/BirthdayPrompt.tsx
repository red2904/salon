import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { translateError } from "@/lib/errorTranslation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Gift, X } from "lucide-react";
import { toast } from "sonner";

const BirthdayPrompt = ({ onDismiss }: { onDismiss: () => void }) => {
  const { user, refetchProfile } = useAuth();
  const [birthDate, setBirthDate] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!birthDate || !user) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ birth_date: birthDate })
        .eq("user_id", user.id);
      if (error) throw error;
      toast.success("Дата рождения сохранена! Ждите скидки 🎉");
      await refetchProfile();
      onDismiss();
    } catch (err: any) {
      toast.error(translateError(err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-5 shadow-card bg-gradient-to-r from-accent-pink/5 to-primary/5 border-accent-pink/20 relative">
      <button
        onClick={onDismiss}
        className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-4">
        <div className="h-10 w-10 rounded-lg bg-accent-pink/10 flex items-center justify-center shrink-0">
          <Gift className="h-5 w-5 text-accent-pink" />
        </div>
        <div className="flex-1 space-y-3">
          <div>
            <h3 className="font-heading text-sm font-semibold">Укажите дату рождения</h3>
            <p className="font-body text-sm text-muted-foreground mt-1">
              Получайте скидку 25% в день рождения и 3 дня после!
            </p>
          </div>
          <div className="flex items-end gap-3">
            <div className="space-y-1.5 flex-1">
              <Label className="font-ui text-xs">Дата рождения</Label>
              <Input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                max={new Date().toISOString().split("T")[0]}
              />
            </div>
            <Button variant="gradient" size="sm" onClick={handleSave} disabled={loading || !birthDate}>
              {loading ? "..." : "Сохранить"}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default BirthdayPrompt;
