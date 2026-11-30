import { fetchData, updateData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  WheelCategory,
  WheelContact,
  WheelData,
  WheelNeed,
} from "@/components/tools/product-wheel/types";

const KEY = ["tools", "product-wheel"];

export const useProductWheelQuery = (enabled = true) =>
  useQuery<WheelData>({
    queryKey: KEY,
    queryFn: () => fetchData<WheelData>("/tools/product-wheel"),
    enabled,
  });

// Replaces one category (its name, tagline, wheel label and all its products).
export const useUpdateWheelCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: Pick<WheelCategory, "id" | "name" | "tagline" | "wheel" | "products">) =>
      updateData(`/tools/product-wheel/categories/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};

// Replaces the customer-need chips and the contact details.
export const useUpdateWheelSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { needs: WheelNeed[]; contact: WheelContact }) =>
      updateData("/tools/product-wheel/settings", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};
