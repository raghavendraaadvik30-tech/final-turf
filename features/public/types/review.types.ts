export interface Review {
    id: string;
    customerName: string;
    rating: number;
    comment: string;
    createdAt: string;
    isDemo?: boolean;
}