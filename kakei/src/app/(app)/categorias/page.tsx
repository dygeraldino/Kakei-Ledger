import type { Metadata } from "next";

import { CategoryPanel } from "@/components/finance/category-panel";
import { TagPanel } from "@/components/finance/tag-panel";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { listCategories } from "@/modules/categories/data";
import { listTags } from "@/modules/tags/data";

export const metadata: Metadata = {
  title: "Categorías",
};

export default async function CategoriesPage() {
  const { supabase } = await requireUser();
  const [categories, tags] = await Promise.all([
    listCategories(supabase),
    listTags(supabase),
  ]);

  const expenseCategories = categories.filter(
    (category) => category.kind === "expense",
  );
  const incomeCategories = categories.filter(
    (category) => category.kind === "income",
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Categorías"
        description="Clasifica lo que entra y lo que sale. Los nombres no se repiten y cada categoría pertenece a un solo lado del libro."
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <CategoryPanel kind="expense" categories={expenseCategories} />
        <CategoryPanel kind="income" categories={incomeCategories} />
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Las donaciones pueden llevar una categoría de gasto. Las transferencias y
        los cambios de divisas no llevan categoría ni etiquetas: solo mueven
        dinero entre tus cuentas.
      </p>

      <TagPanel tags={tags} />
    </div>
  );
}
