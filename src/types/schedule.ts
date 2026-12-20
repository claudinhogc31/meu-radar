export type PostStatus = 'scheduled' | 'published';

export interface ScheduledPost {
  id: string;
  productTitle: string;
  imageUrl?: string;
  affiliateUrl: string;
  commission: number;
  caption: string;      // Legenda gerada no UGC Studio
  hashtags: string;     // Ex: #achadinhos #shopeevideo
  scheduledAt: string;  // Formato ISO ou "HH:mm" do dia
  status: PostStatus;
  accountHandle?: string;
}
