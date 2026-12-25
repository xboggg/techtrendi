import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { purgeOgCache } from "@/lib/purgeOgCache";
import { needsImageReview } from "@/lib/imageAttribution";
import {
  ImageSourceFields,
  imageSourceColumns,
  imageSourceFormFrom,
  initialImageSourceForm,
  withNewCover,
} from "@/components/admin/ImageSourceFields";
import { AdminLayout } from "./AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Image,
  Loader2,
  Search,
  FileText,
  Clock,
  Calendar,
  Star,
  ChevronLeft,
  ChevronRight,
  ScrollText,
} from "lucide-react";

const ITEMS_PER_PAGE = 15;

interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  category: string;
  cover_image: string | null;
  is_published: boolean;
  read_time_minutes: number | null;
  views: number | null;
  created_at: string;
  updated_at: string;
  is_featured?: boolean;
  image_source_type?: string | null;
  image_credit?: string | null;
  image_caption?: string | null;
  image_source_auto?: boolean | null;
}

const CATEGORIES = [
  { value: "Phones", label: "Phones" },
  { value: "Security", label: "Security" },
  { value: "AI Tech", label: "AI Tech" },
  { value: "Productivity", label: "Productivity" },
  { value: "How-To", label: "How-To" },
  { value: "Smart Income", label: "Smart Income" },
  { value: "Gaming", label: "Gaming" },
  { value: "Accessories", label: "Accessories" },
  { value: "Career in Tech", label: "Career in Tech" },
  { value: "Health Tech", label: "Health Tech" },
  { value: "Remote Work", label: "Remote Work" },
  { value: "Green Tech", label: "Green Tech" },
];

const initialArticleState = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  category: "Phones",
  cover_image: "",
  is_published: false,
  read_time_minutes: 5,
  is_featured: false,
  ...initialImageSourceForm,
};

export default function AdminArticles() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [formData, setFormData] = useState(initialArticleState);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [uploading, setUploading] = useState(false);
  const [editorMode, setEditorMode] = useState<"markdown" | "richtext">("markdown");
  const [currentPage, setCurrentPage] = useState(1);
  const [filterStatus, setFilterStatus] = useState<"all" | "published" | "drafts" | "today" | "featured">("all");
  const [transcriptDialogOpen, setTranscriptDialogOpen] = useState(false);
  const [transcriptText, setTranscriptText] = useState("");
  const [transcriptCategory, setTranscriptCategory] = useState<string>("");
  const [transcriptGenerating, setTranscriptGenerating] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  // Fetch articles
  const { data: articles = [], isLoading } = useQuery({
    queryKey: ["admin-articles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Article[];
    },
  });

  // Create article mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase.from("articles").insert({
        title: data.title,
        slug: data.slug,
        excerpt: data.excerpt || null,
        content: data.content,
        category: data.category,
        cover_image: data.cover_image || null,
        is_published: data.is_published,
        read_time_minutes: data.read_time_minutes,
        is_featured: data.is_featured,
        ...imageSourceColumns(data),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-articles"] });
      toast({ title: "Article created successfully!" });
      resetForm();
    },
    onError: (error) => {
      toast({ title: "Error creating article", description: String(error), variant: "destructive" });
    },
  });

  // Update article mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const { error } = await supabase
        .from("articles")
        .update({
          title: data.title,
          slug: data.slug,
          excerpt: data.excerpt || null,
          content: data.content,
          category: data.category,
          cover_image: data.cover_image || null,
          is_published: data.is_published,
          read_time_minutes: data.read_time_minutes,
          is_featured: data.is_featured,
          ...imageSourceColumns(data),
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw error;
      // Social crawlers read og-meta.php, which caches for 24h before hitting
      // Supabase. Without this, a changed cover image keeps showing the old
      // picture in Telegram/WhatsApp previews. Non-fatal by design.
      await purgeOgCache("blog", data.slug);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-articles"] });
      toast({ title: "Article updated successfully!" });
      resetForm();
    },
    onError: (error) => {
      toast({ title: "Error updating article", description: String(error), variant: "destructive" });
    },
  });

  // Delete article mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("articles").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-articles"] });
      toast({ title: "Article deleted successfully!" });
    },
    onError: (error) => {
      toast({ title: "Error deleting article", description: String(error), variant: "destructive" });
    },
  });

  // Toggle publish status
  const togglePublishMutation = useMutation({
    mutationFn: async ({ id, is_published }: { id: string; is_published: boolean }) => {
      const { error } = await supabase
        .from("articles")
        .update({ is_published, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-articles"] });
      toast({ title: "Article status updated!" });
    },
  });

  const resetForm = () => {
    setFormData(initialArticleState);
    setEditingArticle(null);
    setIsDialogOpen(false);
  };

  const handleEdit = (article: Article) => {
    setEditingArticle(article);
    setFormData({
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt || "",
      content: article.content,
      category: article.category,
      cover_image: article.cover_image || "",
      is_published: article.is_published,
      read_time_minutes: article.read_time_minutes || 5,
      is_featured: article.is_featured || false,
      ...imageSourceFormFrom(article),
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingArticle) {
      updateMutation.mutate({ id: editingArticle.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  };

  const handleTitleChange = (title: string) => {
    setFormData((prev) => ({
      ...prev,
      title,
      slug: prev.slug || generateSlug(title),
    }));
  };

  // Handle image upload via VPS API (with client-side optimization)
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const { optimizeImage } = await import("@/lib/image-optimize");
      const { blob, fileName } = await optimizeImage(file);

      const uploadForm = new FormData();
      uploadForm.append("file", blob, fileName);
      uploadForm.append("folder", "articles");

      const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://db2.techtrendi.com";
      const res = await fetch(`${SUPABASE_URL}/api/upload`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}` },
        body: uploadForm,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Upload failed" }));
        throw new Error(err.error || "Upload failed");
      }

      const { url } = await res.json();
      setFormData((prev) => withNewCover(prev, url, editingArticle ?? undefined));
      toast({ title: "Image uploaded & optimized!" });
    } catch (error) {
      toast({ title: "Error uploading image", description: String(error), variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  // Calculate read time from content
  const calculateReadTime = (content: string) => {
    const wordsPerMinute = 200;
    const words = content.trim().split(/\s+/).length;
    return Math.max(1, Math.ceil(words / wordsPerMinute));
  };

  const handleContentChange = (content: string) => {
    setFormData((prev) => ({
      ...prev,
      content,
      read_time_minutes: calculateReadTime(content),
    }));
  };

  const handleTranscriptSubmit = async () => {
    if (!transcriptText.trim() || transcriptText.trim().length < 100) {
      toast({ title: "Transcript too short", description: "Paste at least 100 characters", variant: "destructive" });
      return;
    }
    setTranscriptGenerating(true);
    try {
      const API_BASE = import.meta.env.VITE_ARTICLE_API_URL || "https://db2.techtrendi.com/api";
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token || "";
      const res = await fetch(`${API_BASE}/transcript-to-article`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          transcript: transcriptText,
          category: transcriptCategory || undefined,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }
      const result = await res.json();
      toast({ title: "Article published from transcript!", description: `"${result.title}" in ${result.category}` });
      queryClient.invalidateQueries({ queryKey: ["admin-articles"] });
      setTranscriptDialogOpen(false);
      setTranscriptText("");
      setTranscriptCategory("");
    } catch (error) {
      toast({ title: "Transcript processing failed", description: String(error), variant: "destructive" });
    } finally {
      setTranscriptGenerating(false);
    }
  };

  // Date quick filter helpers
  const setQuickDateFilter = (preset: "today" | "week" | "month" | "all") => {
    if (preset === "all") {
      setDateFrom("");
      setDateTo("");
      return;
    }
    const now = new Date();
    const to = now.toISOString().slice(0, 10);
    let from = to;
    if (preset === "week") {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      from = d.toISOString().slice(0, 10);
    } else if (preset === "month") {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      from = d.toISOString().slice(0, 10);
    }
    setDateFrom(from);
    setDateTo(to);
    setCurrentPage(1);
  };

  // Filter articles
  const filteredArticles = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const filtered = articles.filter((article) => {
      const matchesSearch =
        article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        article.slug.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = filterCategory === "all" || article.category === filterCategory;
      let matchesStatus = true;
      if (filterStatus === "published") matchesStatus = article.is_published;
      else if (filterStatus === "drafts") matchesStatus = !article.is_published;
      else if (filterStatus === "today") matchesStatus = article.created_at.slice(0, 10) === today;
      else if (filterStatus === "featured") matchesStatus = !!article.is_featured;

      // Date range filter
      let matchesDateRange = true;
      if (dateFrom) {
        matchesDateRange = article.created_at.slice(0, 10) >= dateFrom;
      }
      if (dateTo && matchesDateRange) {
        matchesDateRange = article.created_at.slice(0, 10) <= dateTo;
      }

      return matchesSearch && matchesCategory && matchesStatus && matchesDateRange;
    });

    // Sort by date
    return [...filtered].sort((a, b) => {
      const cmp = a.created_at.localeCompare(b.created_at);
      return sortDirection === "desc" ? -cmp : cmp;
    });
  }, [articles, searchQuery, filterCategory, filterStatus, dateFrom, dateTo, sortDirection]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, filteredArticles.length);
  const paginatedArticles = filteredArticles.slice(startIndex, endIndex);

  const getPageNumbers = () => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 3) pages.push("...");
      const start = Math.max(2, safePage - 1);
      const end = Math.min(totalPages - 1, safePage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (safePage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <AdminLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Articles</h1>
            <p className="text-muted-foreground">Create and manage blog articles</p>
          </div>

          <div className="flex gap-2">
          <Dialog open={transcriptDialogOpen} onOpenChange={setTranscriptDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" onClick={() => { setTranscriptText(""); setTranscriptCategory(""); }}>
                <ScrollText className="w-4 h-4 mr-2" />
                From Transcript
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Article from Transcript</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Paste a transcript from YouTube, podcast, or interview. It will be rewritten into a completely original article and auto-published.
                </p>
                <div className="space-y-2">
                  <Label>Category (optional — auto-detected if empty)</Label>
                  <Select value={transcriptCategory} onValueChange={setTranscriptCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Auto-detect category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-detect</SelectItem>
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Transcript *</Label>
                  <Textarea
                    value={transcriptText}
                    onChange={(e) => setTranscriptText(e.target.value)}
                    placeholder="Paste the full transcript here..."
                    rows={12}
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    {transcriptText.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words
                  </p>
                </div>
                <div className="flex justify-end gap-3 pt-2 border-t">
                  <Button variant="outline" onClick={() => setTranscriptDialogOpen(false)} disabled={transcriptGenerating}>
                    Cancel
                  </Button>
                  <Button onClick={handleTranscriptSubmit} disabled={transcriptGenerating || transcriptText.trim().length < 100}>
                    {transcriptGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Generating (60-90s)...
                      </>
                    ) : (
                      <>
                        <ScrollText className="w-4 h-4 mr-2" />
                        Generate Article
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => { setEditingArticle(null); setFormData(initialArticleState); }}>
                <Plus className="w-4 h-4 mr-2" />
                New Article
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingArticle ? "Edit Article" : "Create New Article"}
                </DialogTitle>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid md:grid-cols-2 gap-4">
                  {/* Title */}
                  <div className="space-y-2">
                    <Label htmlFor="title">Title *</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      placeholder="Enter article title"
                      required
                    />
                  </div>

                  {/* Slug */}
                  <div className="space-y-2">
                    <Label htmlFor="slug">Slug *</Label>
                    <Input
                      id="slug"
                      value={formData.slug}
                      onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
                      placeholder="article-url-slug"
                      required
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {/* Category */}
                  <div className="space-y-2">
                    <Label htmlFor="category">Category *</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) => setFormData((prev) => ({ ...prev, category: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map((cat) => (
                          <SelectItem key={cat.value} value={cat.value}>
                            {cat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Read Time */}
                  <div className="space-y-2">
                    <Label htmlFor="read_time">Read Time (minutes)</Label>
                    <Input
                      id="read_time"
                      type="number"
                      min="1"
                      value={formData.read_time_minutes}
                      onChange={(e) => setFormData((prev) => ({ ...prev, read_time_minutes: parseInt(e.target.value) || 5 }))}
                    />
                  </div>
                </div>

                {/* Cover Image */}
                <div className="space-y-2">
                  <Label>Cover Image</Label>
                  <div className="flex items-center gap-4">
                    <Input
                      type="text"
                      value={formData.cover_image}
                      onChange={(e) => setFormData((prev) => withNewCover(prev, e.target.value, editingArticle ?? undefined))}
                      placeholder="Image URL or upload"
                      className="flex-1"
                    />
                    <label className="cursor-pointer">
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                        disabled={uploading}
                      />
                      <Button type="button" variant="outline" disabled={uploading} asChild>
                        <span>
                          {uploading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Image className="w-4 h-4" />
                          )}
                          <span className="ml-2">Upload</span>
                        </span>
                      </Button>
                    </label>
                  </div>
                  {formData.cover_image && (
                    <img
                      src={formData.cover_image}
                      alt="Cover preview"
                      className="h-32 w-auto rounded-lg object-cover mt-2"
                    />
                  )}
                </div>

                <ImageSourceFields
                  value={formData}
                  onChange={(next) => setFormData((prev) => ({ ...prev, ...next }))}
                  saved={editingArticle ?? undefined}
                />

                {/* Excerpt */}
                <div className="space-y-2">
                  <Label htmlFor="excerpt">Excerpt</Label>
                  <Textarea
                    id="excerpt"
                    value={formData.excerpt}
                    onChange={(e) => setFormData((prev) => ({ ...prev, excerpt: e.target.value }))}
                    placeholder="Brief summary of the article (shown in listings)"
                    rows={2}
                  />
                </div>

                {/* Content */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="content">Content *</Label>
                    <Tabs value={editorMode} onValueChange={(v) => setEditorMode(v as "markdown" | "richtext")}>
                      <TabsList className="h-8">
                        <TabsTrigger value="markdown" className="text-xs px-3 h-7">Markdown</TabsTrigger>
                        <TabsTrigger value="richtext" className="text-xs px-3 h-7">Rich Text</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  {editorMode === "markdown" ? (
                    <Textarea
                      id="content"
                      value={formData.content}
                      onChange={(e) => handleContentChange(e.target.value)}
                      placeholder="Write your article content here... Markdown is supported."
                      rows={15}
                      className="font-mono text-sm"
                      required
                    />
                  ) : (
                    <RichTextEditor
                      value={formData.content}
                      onChange={handleContentChange}
                      placeholder="Write your article content here..."
                    />
                  )}
                  <p className="text-xs text-muted-foreground">
                    Estimated read time: {formData.read_time_minutes} min
                  </p>
                </div>

                {/* Publish & Featured Toggles */}
                <div className="flex flex-wrap items-center gap-6">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="is_published"
                      checked={formData.is_published}
                      onChange={(e) => setFormData((prev) => ({ ...prev, is_published: e.target.checked }))}
                      className="w-4 h-4"
                    />
                    <Label htmlFor="is_published" className="cursor-pointer">
                      Publish immediately
                    </Label>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="is_featured"
                      checked={formData.is_featured}
                      onChange={(e) => setFormData((prev) => ({ ...prev, is_featured: e.target.checked }))}
                      className="w-4 h-4"
                    />
                    <Label htmlFor="is_featured" className="cursor-pointer flex items-center gap-1">
                      <Star className="w-4 h-4 text-yellow-500" />
                      Star for homepage (pictures change every Friday)
                    </Label>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending || updateMutation.isPending}
                  >
                    {(createMutation.isPending || updateMutation.isPending) && (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    )}
                    {editingArticle ? "Update Article" : "Create Article"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search articles..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              className="pl-10"
            />
          </div>
          <Select value={filterCategory} onValueChange={(v) => { setFilterCategory(v); setCurrentPage(1); }}>
            <SelectTrigger className="w-full md:w-48">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {CATEGORIES.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <button
            onClick={() => { setFilterStatus("all"); setCurrentPage(1); }}
            className={`text-left transition-all hover:shadow-md bg-card border border-border rounded-lg p-4 ${filterStatus === "all" ? "ring-2 ring-primary" : ""}`}
          >
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <FileText className="w-4 h-4" />
              <span className="text-sm">Total</span>
            </div>
            <p className="text-2xl font-bold">{articles.length}</p>
          </button>
          <button
            onClick={() => { setFilterStatus((prev) => prev === "published" ? "all" : "published"); setCurrentPage(1); }}
            className={`text-left transition-all hover:shadow-md bg-card border border-border rounded-lg p-4 ${filterStatus === "published" ? "ring-2 ring-green-500" : ""}`}
          >
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Eye className="w-4 h-4" />
              <span className="text-sm">Published</span>
            </div>
            <p className="text-2xl font-bold">{articles.filter((a) => a.is_published).length}</p>
          </button>
          <button
            onClick={() => { setFilterStatus((prev) => prev === "drafts" ? "all" : "drafts"); setCurrentPage(1); }}
            className={`text-left transition-all hover:shadow-md bg-card border border-border rounded-lg p-4 ${filterStatus === "drafts" ? "ring-2 ring-yellow-500" : ""}`}
          >
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <EyeOff className="w-4 h-4" />
              <span className="text-sm">Drafts</span>
            </div>
            <p className="text-2xl font-bold">{articles.filter((a) => !a.is_published).length}</p>
          </button>
          <button
            onClick={() => { setFilterStatus((prev) => prev === "today" ? "all" : "today"); setCurrentPage(1); }}
            className={`text-left transition-all hover:shadow-md bg-card border border-border rounded-lg p-4 ${filterStatus === "today" ? "ring-2 ring-blue-500" : ""}`}
          >
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Calendar className="w-4 h-4" />
              <span className="text-sm">Today</span>
            </div>
            <p className="text-2xl font-bold">{articles.filter((a) => a.created_at.slice(0, 10) === new Date().toISOString().slice(0, 10)).length}</p>
          </button>
          <button
            onClick={() => { setFilterStatus((prev) => prev === "featured" ? "all" : "featured"); setCurrentPage(1); }}
            className={`text-left transition-all hover:shadow-md bg-card border border-border rounded-lg p-4 ${filterStatus === "featured" ? "ring-2 ring-yellow-500" : ""}`}
          >
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Star className="w-4 h-4 text-yellow-500" />
              <span className="text-sm">Featured</span>
            </div>
            <p className="text-2xl font-bold">{articles.filter((a) => a.is_featured).length}</p>
          </button>
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Eye className="w-4 h-4" />
              <span className="text-sm">Total Views</span>
            </div>
            <p className="text-2xl font-bold">
              {articles.reduce((sum, a) => sum + (a.views || 0), 0).toLocaleString()}
            </p>
          </div>
        </div>

        {/* Date Range Filter */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground whitespace-nowrap">From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setCurrentPage(1); }}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground whitespace-nowrap">To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setCurrentPage(1); }}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="flex items-center gap-1">
            <Button variant={dateFrom && dateFrom === dateTo && dateFrom === new Date().toISOString().slice(0, 10) ? "default" : "outline"} size="sm" onClick={() => setQuickDateFilter("today")}>Today</Button>
            <Button variant="outline" size="sm" onClick={() => setQuickDateFilter("week")}>This Week</Button>
            <Button variant="outline" size="sm" onClick={() => setQuickDateFilter("month")}>This Month</Button>
            <Button variant={!dateFrom && !dateTo ? "default" : "outline"} size="sm" onClick={() => setQuickDateFilter("all")}>All</Button>
          </div>
        </div>

        {/* Articles Table */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
            </div>
          ) : filteredArticles.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No articles found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Article</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Views</TableHead>
                  <TableHead>
                    <button
                      onClick={() => setSortDirection(sortDirection === "desc" ? "asc" : "desc")}
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                    >
                      Date {sortDirection === "desc" ? "\u2193" : "\u2191"}
                    </button>
                  </TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedArticles.map((article) => (
                  <TableRow key={article.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {article.cover_image ? (
                          <img
                            src={article.cover_image}
                            alt=""
                            className="w-12 h-12 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                            <FileText className="w-5 h-5 text-muted-foreground" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-foreground line-clamp-1 flex items-center gap-1">
                            {article.is_featured && <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />}
                            {article.title}
                          </p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {article.read_time_minutes || 5} min read
                          </p>
                          {needsImageReview(article) && (
                            <span className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                              Image source: not set
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {CATEGORIES.find((c) => c.value === article.category)?.label || article.category}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={article.is_published ? "default" : "outline"}
                        className={article.is_published ? "bg-green-500/10 text-green-600" : ""}
                      >
                        {article.is_published ? "Published" : "Draft"}
                      </Badge>
                    </TableCell>
                    <TableCell>{(article.views || 0).toLocaleString()}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Calendar className="w-3 h-3" />
                        {formatDate(article.created_at)}
                      </div>
                      {article.updated_at && article.updated_at.slice(0, 10) !== article.created_at.slice(0, 10) && (
                        <div className="text-xs text-muted-foreground/70 mt-0.5">
                          Updated: {formatDate(article.updated_at)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            togglePublishMutation.mutate({
                              id: article.id,
                              is_published: !article.is_published,
                            })
                          }
                          title={article.is_published ? "Unpublish" : "Publish"}
                        >
                          {article.is_published ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(article)}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (confirm("Are you sure you want to delete this article?")) {
                              deleteMutation.mutate(article.id);
                            }
                          }}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}

          {/* Pagination */}
          {filteredArticles.length > ITEMS_PER_PAGE && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border">
              <p className="text-sm text-muted-foreground">
                Showing {startIndex + 1}-{endIndex} of {filteredArticles.length}
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-border bg-card text-foreground text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted/50 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {getPageNumbers().map((page, idx) =>
                  page === "..." ? (
                    <span key={`ellipsis-${idx}`} className="px-2 text-sm text-muted-foreground">...</span>
                  ) : (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`inline-flex items-center justify-center w-8 h-8 rounded-md text-sm transition-colors ${
                        safePage === page
                          ? "bg-primary text-primary-foreground font-medium"
                          : "border border-border bg-card text-foreground hover:bg-muted/50"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-border bg-card text-foreground text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted/50 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
