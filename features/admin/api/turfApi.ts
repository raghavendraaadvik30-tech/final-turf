export type Turf = {
  turf_id: string;
  turf_name?: string;
  contact_number: string;
  email: string;
  location: string | null;
};

export type TurfFormValues = {
  email: string;
  contact_number: string;
  location: string;
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    const fieldErrors = Array.isArray(json?.errors)
      ? json.errors.map((e: { field?: string; message?: string }) => `${e.field}: ${e.message}`).join("; ")
      : "";
    throw new Error(fieldErrors || json?.message || json?.error || "Something went wrong");
  }
  return (json?.data ?? json) as T;
}

export async function getTurfs(): Promise<Turf[]> {
  const data = await request<any>("/api/turfs?limit=100");
  if (Array.isArray(data)) return data;
  return data?.items ?? data?.turfs ?? [];
}

export function createTurf(values: TurfFormValues) {
  return request<Turf>("/api/turfs", {
    method: "POST",
    body: JSON.stringify({
      email: values.email.trim(),
      contact_number: values.contact_number.replace(/[\s-]/g, ""),
      location: values.location.trim(),
    }),
  });
}

export function updateTurf(id: string, values: TurfFormValues) {
  return request<Turf>(`/api/turfs/${id}`, {
    method: "PATCH",
    body: JSON.stringify({
      email: values.email.trim(),
      contact_number: values.contact_number.replace(/[\s-]/g, ""),
      location: values.location.trim(),
    }),
  });
}

export function deleteTurf(id: string) {
  return request<unknown>(`/api/turfs/${id}`, { method: "DELETE" });
}

