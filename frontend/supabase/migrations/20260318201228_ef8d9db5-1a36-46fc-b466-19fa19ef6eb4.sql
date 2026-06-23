
CREATE POLICY "Masters can view own appointments"
ON public.appointments FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.masters
    WHERE masters.id = appointments.master_id
      AND masters.user_id = auth.uid()
  )
);
