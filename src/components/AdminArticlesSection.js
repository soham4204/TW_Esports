import React, { useState, useEffect, useCallback } from 'react';
import { db, auth } from '../firebase-config';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  Search, 
  X, 
  Check, 
  Upload, 
  Loader2, 
  Globe, 
  Newspaper, 
  Clock, 
  Sparkles,
  Bold,
  Italic,
  List,
  Quote,
  Image as ImageIcon,
  Link as LinkIcon,
  Video,
  FileText
} from 'lucide-react';
import ArticleRenderer from './ArticleRenderer';
import axios from 'axios';

const CLOUDINARY_UPLOAD_PRESET = "R7Esports";
const CLOUDINARY_CLOUD_NAME = "dihawgvdz";

const DEFAULT_CATEGORIES = [
  'Esports News',
  'Brawl Stars',
  'Guides & Tips',
  'R7 Announcements'
];

const GAMES = [
  'All Games',
  'Brawl Stars',
  'Other Games'
];

export default function AdminArticlesSection() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedGame, setSelectedGame] = useState('All Games');
  const [selectedStatus, setSelectedStatus] = useState('All');

  // Form / Editor State
  const [showEditor, setShowEditor] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingInline, setIsUploadingInline] = useState(false);
  const [editorTab, setEditorTab] = useState('write'); // 'write' | 'preview'
  const [message, setMessage] = useState({ text: '', type: '' });

  // Fields
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManual, setSlugManual] = useState(false);
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [category, setCategory] = useState('Esports News');
  const [game, setGame] = useState('Brawl Stars');
  const [author, setAuthor] = useState('R7 Esports');
  const [isFeatured, setIsFeatured] = useState(false);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [status, setStatus] = useState('draft');

  // Preview Modal
  const [previewArticle, setPreviewArticle] = useState(null);

  // Helper: slugify
  const slugify = (text) => {
    return String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  // Build reliable admin credentials (supports both passcode session token and Firebase Admin email login)
  const getAdminCredentials = useCallback(async () => {
    const sessionToken = sessionStorage.getItem('r7_admin_token') || '';
    let idToken = '';
    if (auth.currentUser) {
      try {
        idToken = await auth.currentUser.getIdToken();
      } catch (e) {}
    }
    const primaryToken = sessionToken || idToken;
    const headers = {};
    if (primaryToken) headers.Authorization = `Bearer ${primaryToken}`;
    if (idToken) headers['X-Firebase-Token'] = idToken;
    return { token: primaryToken, headers };
  }, []);

  // Fetch all articles cleanly via Admin API (works even before Firestore rules publish)
  const fetchAdminArticles = useCallback(async () => {
    try {
      const creds = await getAdminCredentials();
      if (!creds.token) return;
      const res = await axios.get('/api/articles/manage', {
        params: { action: 'list', token: creds.token },
        headers: creds.headers
      });
      if (res.data?.success && Array.isArray(res.data.articles)) {
        setArticles(res.data.articles);
      }
    } catch (err) {
      console.warn('Admin articles API list fallback:', err?.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }, [getAdminCredentials]);

  // Real-time listener for articles from Firestore + API sync
  useEffect(() => {
    fetchAdminArticles();

    const unsubscribe = db.collection('articles')
      .onSnapshot((snapshot) => {
        const list = [];
        snapshot.forEach(doc => {
          list.push({ id: doc.id, ...doc.data() });
        });
        list.sort((a, b) => {
          const tA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : (new Date(a.updatedAt || a.createdAt || 0).getTime());
          const tB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : (new Date(b.updatedAt || b.createdAt || 0).getTime());
          return tB - tA;
        });
        setArticles(list);
        setLoading(false);
      }, () => {
        // Fallback already handled via fetchAdminArticles()
        setLoading(false);
      });

    return () => unsubscribe();
  }, [fetchAdminArticles]);

  // Update slug automatically when title changes (unless admin manually typed a slug)
  const handleTitleChange = (val) => {
    setTitle(val);
    if (!slugManual) {
      setSlug(slugify(val));
    }
  };

  // Cloudinary cover upload
  const handleCoverUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (PNG, JPG, WEBP).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert('Image size exceeds 10MB limit. Please choose a smaller image.');
      return;
    }

    setIsUploadingCover(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.secure_url) {
        setCoverImage(data.secure_url);
      } else {
        throw new Error(data.error?.message || 'Upload failed');
      }
    } catch (err) {
      console.error('Cover upload failed:', err);
      alert('Cover upload failed: ' + err.message);
    } finally {
      setIsUploadingCover(false);
    }
  };

  // Inline Image Upload: uploads to Cloudinary and inserts markdown image tag into content
  const handleInlineImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsUploadingInline(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.secure_url) {
        const altText = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        const markdownTag = `\n\n![${altText}](${data.secure_url})\n\n`;
        setContent(prev => prev + markdownTag);
        setMessage({ text: 'Inline image uploaded and added to article content!', type: 'success' });
        setTimeout(() => setMessage({ text: '', type: '' }), 4000);
      }
    } catch (err) {
      alert('Inline image upload failed: ' + err.message);
    } finally {
      setIsUploadingInline(false);
    }
  };

  // Content formatting toolbar helpers
  const insertFormatting = (prefix, suffix = '') => {
    const textarea = document.getElementById('article-content-textarea');
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = content.substring(start, end) || 'text';
    const replacement = prefix + selectedText + suffix;

    const newContent = content.substring(0, start) + replacement + content.substring(end);
    setContent(newContent);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + selectedText.length);
    }, 50);
  };

  const insertLinkPrompt = () => {
    const url = window.prompt('Enter destination URL (e.g., https://...):', 'https://');
    if (!url) return;
    const label = window.prompt('Enter link text:', 'Click here') || url;
    insertFormatting(`[${label}](`, `${url})`);
  };

  const insertVideoPrompt = () => {
    const url = window.prompt('Enter YouTube video URL (e.g., https://www.youtube.com/watch?v=...):');
    if (!url) return;
    setContent(prev => prev + `\n\n${url.trim()}\n\n`);
  };

  // Reset form
  const resetForm = () => {
    setTitle('');
    setSlug('');
    setSlugManual(false);
    setDescription('');
    setContent('');
    setCoverImage('');
    setCategory('Esports News');
    setGame('Brawl Stars');
    setAuthor('R7 Esports');
    setIsFeatured(false);
    setSeoTitle('');
    setSeoDescription('');
    setStatus('draft');
    setIsEditing(false);
    setEditingId(null);
    setEditorTab('write');
  };

  // Open Edit Mode
  const handleEdit = (art) => {
    setIsEditing(true);
    setEditingId(art.id);
    setTitle(art.title || '');
    setSlug(art.slug || '');
    setSlugManual(true);
    setDescription(art.description || '');
    setContent(art.content || '');
    setCoverImage(art.coverImage || '');
    setCategory(art.category || 'Esports News');
    setGame(art.game || 'Brawl Stars');
    setAuthor(art.author || 'R7 Esports');
    setIsFeatured(Boolean(art.isFeatured));
    setSeoTitle(art.seoTitle || art.title || '');
    setSeoDescription(art.seoDescription || art.description || '');
    setStatus(art.status || 'draft');
    setShowEditor(true);
    window.scrollTo({ top: 300, behavior: 'smooth' });
  };

  // Save handler (draft or publish)
  const handleSave = async (targetStatus) => {
    if (!title.trim()) {
      alert('Please enter an article title.');
      return;
    }

    if (!content.trim()) {
      alert('Please write article content.');
      return;
    }

    setIsSubmitting(true);

    try {
      const creds = await getAdminCredentials();
      const payload = {
        action: 'save',
        token: creds.token,
        id: isEditing ? editingId : undefined,
        title: title.trim(),
        slug: slug.trim(),
        description: description.trim(),
        content,
        coverImage,
        category,
        game,
        author: author.trim() || 'R7 Esports',
        status: targetStatus || status,
        isFeatured,
        seoTitle: (seoTitle || title).trim(),
        seoDescription: (seoDescription || description).trim()
      };

      const res = await axios.post('/api/articles/manage', payload, {
        headers: creds.headers
      });

      if (res.data?.success) {
        setMessage({
          text: targetStatus === 'published' ? '🎉 Article successfully published!' : '✅ Article saved as draft!',
          type: 'success'
        });
        resetForm();
        setShowEditor(false);
        fetchAdminArticles();
        setTimeout(() => setMessage({ text: '', type: '' }), 5000);
      }
    } catch (err) {
      console.error('Failed to save article:', err);
      alert('Error saving article: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle publish / unpublish
  const handleToggleStatus = async (art, nextStatus) => {
    try {
      const creds = await getAdminCredentials();
      const res = await axios.post('/api/articles/manage', {
        action: 'toggle_status',
        token: creds.token,
        id: art.id,
        status: nextStatus
      }, {
        headers: creds.headers
      });

      if (res.data?.success) {
        setMessage({ text: `Article "${art.title}" is now ${nextStatus}!`, type: 'success' });
        fetchAdminArticles();
        setTimeout(() => setMessage({ text: '', type: '' }), 4000);
      }
    } catch (err) {
      alert('Failed to update status: ' + (err.response?.data?.error || err.message));
    }
  };

  // Delete handler
  const handleDelete = async (art) => {
    const confirm = window.confirm(`Are you sure you want to delete the article: "${art.title}"?\nThis action cannot be undone.`);
    if (!confirm) return;

    try {
      const creds = await getAdminCredentials();
      await axios.post('/api/articles/manage', {
        action: 'delete',
        token: creds.token,
        id: art.id
      }, {
        headers: creds.headers
      });
      setMessage({ text: 'Article deleted successfully.', type: 'success' });
      fetchAdminArticles();
      setTimeout(() => setMessage({ text: '', type: '' }), 4000);
    } catch (err) {
      alert('Failed to delete: ' + (err.response?.data?.error || err.message));
    }
  };

  // Filtered Articles List
  const filteredArticles = articles.filter(art => {
    // Search
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (art.title || '').toLowerCase().includes(q);
      const matchSlug = (art.slug || '').toLowerCase().includes(q);
      const matchDesc = (art.description || '').toLowerCase().includes(q);
      const matchAuthor = (art.author || '').toLowerCase().includes(q);
      if (!matchTitle && !matchSlug && !matchDesc && !matchAuthor) return false;
    }
    // Category
    if (selectedCategory !== 'All' && art.category !== selectedCategory) return false;
    // Game
    if (selectedGame !== 'All Games' && art.game !== selectedGame) return false;
    // Status
    if (selectedStatus !== 'All' && art.status !== selectedStatus) return false;

    return true;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Top Banner / Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-gray-900 border border-gray-800 p-6 rounded-2xl shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <Newspaper className="h-6 w-6 text-yellow-400" />
            <h2 className="text-2xl font-black text-white">News & Articles Manager</h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-yellow-500/20 text-yellow-400 font-bold border border-yellow-500/30">
              {articles.length} Articles
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Publish competitive news, brawl stars updates, tournament announcements, and esports guides.
          </p>
        </div>

        <button
          onClick={() => {
            if (showEditor) {
              resetForm();
              setShowEditor(false);
            } else {
              resetForm();
              setShowEditor(true);
            }
          }}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all shadow-lg ${
            showEditor 
              ? 'bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700' 
              : 'bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-black shadow-yellow-500/20'
          }`}
        >
          {showEditor ? <X size={18} /> : <Plus size={18} />}
          <span>{showEditor ? 'Close Editor' : 'Create New Article'}</span>
        </button>
      </div>

      {/* Global Status Notification */}
      {message.text && (
        <div className={`p-4 rounded-xl flex items-center gap-3 text-sm font-semibold border shadow-lg ${
          message.type === 'success' 
            ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200' 
            : 'bg-rose-950/80 border-rose-500/50 text-rose-200'
        }`}>
          <Check className="h-5 w-5 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ARTICLE EDITOR (CREATE / EDIT) */}
      {/* ========================================================================= */}
      {showEditor && (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-center justify-between border-b border-gray-800 pb-4">
            <div>
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                {isEditing ? <Edit className="text-yellow-400" size={20} /> : <Plus className="text-yellow-400" size={20} />}
                <span>{isEditing ? 'Edit Esports Article' : 'Create New Esports Article'}</span>
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Fill in the article details, write content with headings, and upload high-res images.
              </p>
            </div>
            <button
              onClick={() => { resetForm(); setShowEditor(false); }}
              className="p-2 hover:bg-gray-800 text-gray-400 hover:text-white rounded-xl transition"
            >
              <X size={20} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Main Content */}
            <div className="lg:col-span-2 space-y-5">
              {/* Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300 flex items-center justify-between">
                  <span>Article Title *</span>
                  <span className="text-[11px] text-gray-500 font-normal">{title.length} chars</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="e.g. Brawl Stars World Championship Qualifiers: Everything You Need To Know"
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-yellow-500 text-base font-bold"
                  required
                />
              </div>

              {/* URL Slug */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-300">
                    URL Slug (SEO URL) *
                  </label>
                  <button
                    type="button"
                    onClick={() => { setSlugManual(false); setSlug(slugify(title)); }}
                    className="text-[11px] text-yellow-400 hover:underline"
                  >
                    Reset from title
                  </button>
                </div>
                <div className="flex items-center rounded-xl bg-gray-950 border border-gray-800 px-3 py-2 text-sm text-gray-400 font-mono">
                  <span className="text-gray-600 select-none hidden sm:inline">https://r7esports.in/news/</span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => { setSlugManual(true); setSlug(slugify(e.target.value)); }}
                    placeholder="custom-article-slug"
                    className="bg-transparent text-yellow-400 font-mono w-full focus:outline-none ml-1"
                    required
                  />
                </div>
              </div>

              {/* Short Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300 flex items-center justify-between">
                  <span>Short Summary / Lead Paragraph *</span>
                  <span className="text-[11px] text-gray-500 font-normal">{description.length}/250</span>
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="A concise 1-2 sentence hook displayed on news cards and search engine results..."
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl p-3 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-yellow-500"
                />
              </div>

              {/* Article Content with Editor Toolbar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-300">
                    Full Article Content *
                  </label>
                  <div className="flex items-center bg-gray-950 p-1 rounded-xl border border-gray-800 text-xs">
                    <button
                      type="button"
                      onClick={() => setEditorTab('write')}
                      className={`px-3 py-1 rounded-lg font-bold transition ${editorTab === 'write' ? 'bg-yellow-500 text-black' : 'text-gray-400 hover:text-white'}`}
                    >
                      Write
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorTab('preview')}
                      className={`px-3 py-1 rounded-lg font-bold transition ${editorTab === 'preview' ? 'bg-yellow-500 text-black' : 'text-gray-400 hover:text-white'}`}
                    >
                      Live Preview
                    </button>
                  </div>
                </div>

                {editorTab === 'write' ? (
                  <div className="border border-gray-800 rounded-xl overflow-hidden bg-gray-950">
                    {/* Rich Formatting Toolbar */}
                    <div className="p-2 bg-gray-900 border-b border-gray-800 flex items-center gap-1 flex-wrap text-xs">
                      <button
                        type="button"
                        onClick={() => insertFormatting('## ')}
                        className="p-1.5 hover:bg-gray-800 text-gray-300 rounded font-black flex items-center gap-1"
                        title="Heading 2"
                      >
                        <span className="text-xs">H2</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormatting('### ')}
                        className="p-1.5 hover:bg-gray-800 text-gray-300 rounded font-black flex items-center gap-1"
                        title="Heading 3"
                      >
                        <span className="text-xs">H3</span>
                      </button>
                      <div className="h-4 w-px bg-gray-700 mx-1" />
                      <button
                        type="button"
                        onClick={() => insertFormatting('**', '**')}
                        className="p-1.5 hover:bg-gray-800 text-gray-300 rounded"
                        title="Bold text"
                      >
                        <Bold size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormatting('*', '*')}
                        className="p-1.5 hover:bg-gray-800 text-gray-300 rounded"
                        title="Italic text"
                      >
                        <Italic size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormatting('> ')}
                        className="p-1.5 hover:bg-gray-800 text-gray-300 rounded"
                        title="Quote"
                      >
                        <Quote size={14} />
                      </button>
                      <div className="h-4 w-px bg-gray-700 mx-1" />
                      <button
                        type="button"
                        onClick={() => insertFormatting('- ')}
                        className="p-1.5 hover:bg-gray-800 text-gray-300 rounded"
                        title="Bullet list"
                      >
                        <List size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormatting('1. ')}
                        className="p-1.5 hover:bg-gray-800 text-gray-300 rounded font-mono font-bold"
                        title="Numbered list"
                      >
                        1.
                      </button>
                      <div className="h-4 w-px bg-gray-700 mx-1" />
                      <button
                        type="button"
                        onClick={insertLinkPrompt}
                        className="p-1.5 hover:bg-gray-800 text-gray-300 rounded flex items-center gap-1"
                        title="Insert Link"
                      >
                        <LinkIcon size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={insertVideoPrompt}
                        className="p-1.5 hover:bg-gray-800 text-gray-300 rounded flex items-center gap-1"
                        title="Insert YouTube Video Embed"
                      >
                        <Video size={14} />
                      </button>

                      <label 
                        className="p-1.5 hover:bg-gray-800 text-indigo-400 hover:text-indigo-300 rounded flex items-center gap-1 cursor-pointer transition-colors ml-auto"
                        title="Upload & Insert Image in Content"
                      >
                        {isUploadingInline ? <Loader2 size={14} className="animate-spin text-indigo-400" /> : <ImageIcon size={14} />}
                        <span className="text-[11px] font-bold">Add Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleInlineImageUpload}
                          disabled={isUploadingInline}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <textarea
                      id="article-content-textarea"
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      rows={14}
                      placeholder="Write your article using headings (## Heading), bullet lists (- item), images, and paragraphs..."
                      className="w-full bg-transparent p-4 text-white text-sm sm:text-base leading-relaxed focus:outline-none font-sans"
                      required
                    />
                  </div>
                ) : (
                  <div className="border border-gray-800 rounded-xl p-6 bg-slate-950 min-h-[350px]">
                    <ArticleRenderer content={content} />
                  </div>
                )}
              </div>
            </div>

            {/* Right 1 Col: Metadata, Cover Image & SEO */}
            <div className="space-y-5 bg-gray-950/60 p-5 rounded-2xl border border-gray-800 h-fit">
              <h4 className="text-sm font-black text-white uppercase tracking-wider border-b border-gray-800 pb-2">
                Article Details & SEO
              </h4>

              {/* Cover Image Upload */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300 flex items-center justify-between">
                  <span>Cover Image</span>
                  {coverImage && (
                    <button
                      type="button"
                      onClick={() => setCoverImage('')}
                      className="text-[11px] text-rose-400 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </label>

                {coverImage ? (
                  <div className="relative rounded-xl overflow-hidden border border-gray-800 group aspect-video">
                    <img src={coverImage} alt="Cover preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <label className="px-3 py-1.5 bg-yellow-500 text-black font-bold text-xs rounded-lg cursor-pointer">
                        Change Image
                        <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                      </label>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-800 hover:border-yellow-500/50 rounded-xl cursor-pointer transition-colors bg-gray-900/50 group">
                    {isUploadingCover ? (
                      <Loader2 className="h-8 w-8 text-yellow-500 animate-spin mb-2" />
                    ) : (
                      <Upload className="h-8 w-8 text-gray-500 group-hover:text-yellow-400 mb-2 transition-colors" />
                    )}
                    <span className="text-xs font-bold text-gray-300">
                      {isUploadingCover ? 'Uploading to Cloudinary...' : 'Upload Cover Image'}
                    </span>
                    <span className="text-[10px] text-gray-500 mt-1">PNG, JPG, WEBP up to 10MB</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverUpload}
                      disabled={isUploadingCover}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                >
                  {DEFAULT_CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  {category && !DEFAULT_CATEGORIES.includes(category) && (
                    <option value={category}>{category}</option>
                  )}
                </select>
              </div>

              {/* Game */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300">Esports Game</label>
                <select
                  value={game}
                  onChange={(e) => setGame(e.target.value)}
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                >
                  {GAMES.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              {/* Author */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300">Author</label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="R7 Esports"
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                />
              </div>

              {/* Featured Article Toggle */}
              <label className="flex items-center gap-3 p-3 bg-gray-900 rounded-xl border border-gray-800 cursor-pointer hover:border-yellow-500/40 transition">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 rounded text-yellow-500 focus:ring-yellow-500"
                />
                <div>
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles size={13} className="text-yellow-400" /> Featured Article
                  </span>
                  <p className="text-[10px] text-gray-400">Highlights this article as hero banner on /news</p>
                </div>
              </label>

              {/* SEO Meta Fields */}
              <div className="pt-2 border-t border-gray-800 space-y-3">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                  <Globe size={12} /> Google Search & SEO Preview
                </p>
                <div>
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder="Custom SEO Title (defaults to title)"
                    className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-yellow-500"
                  />
                </div>
                <div>
                  <textarea
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    rows={2}
                    placeholder="Custom Meta Description (defaults to summary)"
                    className="w-full bg-gray-900 border border-gray-800 rounded-xl p-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-yellow-500"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-gray-800 space-y-2">
                <button
                  type="button"
                  onClick={() => setPreviewArticle({
                    title,
                    slug,
                    description,
                    content,
                    coverImage,
                    category,
                    game,
                    author,
                    publishedAt: new Date(),
                    readingTime: Math.max(1, Math.ceil(content.split(/\s+/).length / 200))
                  })}
                  className="w-full py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
                >
                  <Eye size={14} /> Preview Full Layout
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSave('draft')}
                    disabled={isSubmitting}
                    className="py-2.5 bg-gray-800 hover:bg-gray-700 text-yellow-400 border border-yellow-500/30 text-xs font-bold rounded-xl transition disabled:opacity-50"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSave('published')}
                    disabled={isSubmitting}
                    className="py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-xl transition shadow-lg shadow-emerald-600/20 disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {isSubmitting ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                    Publish Now
                  </button>
                </div>

                {isEditing && status === 'published' && (
                  <button
                    type="button"
                    onClick={() => handleSave('unpublished')}
                    disabled={isSubmitting}
                    className="w-full py-2 bg-rose-950/40 hover:bg-rose-900/40 text-rose-300 border border-rose-800/60 text-xs font-bold rounded-xl transition"
                  >
                    Unpublish Article
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ARTICLES MANAGEMENT TABLE */}
      {/* ========================================================================= */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl">
        {/* Table Filters & Search */}
        <div className="p-5 bg-gray-950/70 border-b border-gray-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles by title, slug, or author..."
              className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {DEFAULT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>

            {/* Game Filter */}
            <select
              value={selectedGame}
              onChange={(e) => setSelectedGame(e.target.value)}
              className="bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none"
            >
              {GAMES.map(g => <option key={g} value={g}>{g}</option>)}
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="unpublished">Unpublished</option>
            </select>
          </div>
        </div>

        {/* Table Content */}
        {loading ? (
          <div className="py-20 text-center text-gray-400">
            <Loader2 size={28} className="animate-spin mx-auto text-yellow-500 mb-2" />
            <p className="text-sm">Loading articles from Firestore...</p>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="py-16 text-center text-gray-400 bg-gray-950/40">
            <FileText size={32} className="mx-auto mb-2 text-gray-600" />
            <p className="font-bold text-gray-300">No articles found</p>
            <p className="text-xs text-gray-500 mt-1">
              {searchQuery || selectedCategory !== 'All' || selectedStatus !== 'All' 
                ? 'Try adjusting your search query or filters.' 
                : 'Click "Create New Article" to write your first esports story!'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-800/80 text-gray-400 text-xs uppercase tracking-wider border-b border-gray-800">
                <tr>
                  <th className="py-3.5 px-4">Article</th>
                  <th className="py-3.5 px-4">Game / Category</th>
                  <th className="py-3.5 px-4">Author</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4">Published Date</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60">
                {filteredArticles.map(art => {
                  const isPub = art.status === 'published';
                  const isDraft = art.status === 'draft';

                  let formattedDate = 'Not published';
                  if (art.publishedAt) {
                    try {
                      const d = art.publishedAt.toDate ? art.publishedAt.toDate() : new Date(art.publishedAt);
                      formattedDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                    } catch {}
                  }

                  return (
                    <tr key={art.id} className="hover:bg-gray-850/50 transition-colors">
                      {/* Title + Thumbnail + Slug */}
                      <td className="py-3.5 px-4 max-w-sm">
                        <div className="flex items-center gap-3">
                          {art.coverImage ? (
                            <img src={art.coverImage} alt="" className="w-12 h-12 rounded-lg object-cover border border-gray-800 shrink-0" />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-gray-800 flex items-center justify-center shrink-0 text-gray-600">
                              <Newspaper size={18} />
                            </div>
                          )}
                          <div className="truncate">
                            <div className="font-bold text-white text-sm truncate flex items-center gap-1.5">
                              {art.isFeatured && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                                  Featured
                                </span>
                              )}
                              <span className="truncate">{art.title}</span>
                            </div>
                            <div className="text-xs font-mono text-gray-500 truncate mt-0.5">
                              /news/{art.slug}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Game / Category */}
                      <td className="py-3.5 px-4">
                        <span className="text-xs font-bold text-indigo-300 block">{art.game || 'All Games'}</span>
                        <span className="text-[11px] text-gray-400 font-medium">{art.category || 'Esports'}</span>
                      </td>

                      {/* Author */}
                      <td className="py-3.5 px-4 text-xs font-medium text-gray-300">
                        {art.author || 'R7 Esports'}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide uppercase ${
                          isPub 
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                            : isDraft
                            ? 'bg-amber-500/20 text-yellow-400 border border-amber-500/30'
                            : 'bg-gray-800 text-gray-400 border border-gray-700'
                        }`}>
                          {art.status}
                        </span>
                      </td>

                      {/* Published Date */}
                      <td className="py-3.5 px-4 text-xs font-mono text-gray-400">
                        {formattedDate}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Preview Button */}
                          <button
                            onClick={() => setPreviewArticle(art)}
                            className="p-1.5 hover:bg-gray-800 text-gray-400 hover:text-indigo-400 rounded-lg transition"
                            title="Preview Article"
                          >
                            <Eye size={15} />
                          </button>

                          {/* Edit Button */}
                          <button
                            onClick={() => handleEdit(art)}
                            className="p-1.5 hover:bg-gray-800 text-gray-400 hover:text-yellow-400 rounded-lg transition"
                            title="Edit Article"
                          >
                            <Edit size={15} />
                          </button>

                          {/* Publish / Unpublish Toggle */}
                          {isPub ? (
                            <button
                              onClick={() => handleToggleStatus(art, 'unpublished')}
                              className="px-2 py-1 bg-gray-800 hover:bg-rose-900/40 text-gray-400 hover:text-rose-300 rounded-lg text-xs font-bold transition"
                              title="Unpublish this article"
                            >
                              Unpublish
                            </button>
                          ) : (
                            <button
                              onClick={() => handleToggleStatus(art, 'published')}
                              className="px-2 py-1 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-bold transition"
                              title="Publish this article"
                            >
                              Publish
                            </button>
                          )}

                          {/* Delete Button */}
                          <button
                            onClick={() => handleDelete(art)}
                            className="p-1.5 hover:bg-rose-950/40 text-gray-500 hover:text-rose-400 rounded-lg transition"
                            title="Delete Article"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* ARTICLE PREVIEW MODAL */}
      {/* ========================================================================= */}
      {previewArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-yellow-500/20 text-yellow-400 font-bold border border-yellow-500/30">
                  Preview Mode
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  /news/{previewArticle.slug || 'article-preview'}
                </span>
              </div>
              <button
                onClick={() => setPreviewArticle(null)}
                className="p-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl transition"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 mt-6 space-y-6">
              {/* Badges */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs px-3 py-1 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold uppercase tracking-wider">
                  {previewArticle.game || 'All Games'}
                </span>
                <span className="text-xs px-3 py-1 rounded-full bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 font-bold">
                  {previewArticle.category || 'Esports'}
                </span>
              </div>

              {/* Title */}
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight">
                {previewArticle.title}
              </h1>

              {/* Description */}
              {previewArticle.description && (
                <p className="text-lg text-slate-300 leading-relaxed font-medium border-l-4 border-yellow-500 pl-4">
                  {previewArticle.description}
                </p>
              )}

              {/* Author & Date Bar */}
              <div className="flex items-center justify-between border-y border-slate-800 py-3.5 text-xs text-slate-400 font-mono">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-yellow-500 to-amber-600 flex items-center justify-center text-black font-bold text-xs">
                    R7
                  </div>
                  <div>
                    <span className="text-white font-bold block">{previewArticle.author || 'R7 Esports'}</span>
                    <span>Staff Writer</span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1">
                    <Clock size={13} /> {previewArticle.readingTime || 3} min read
                  </span>
                  <span>{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                </div>
              </div>

              {/* Cover Image */}
              {previewArticle.coverImage && (
                <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-2xl">
                  <img src={previewArticle.coverImage} alt={previewArticle.title} className="w-full max-h-[480px] object-cover" />
                </div>
              )}

              {/* Content Rendered */}
              <div className="pt-4">
                <ArticleRenderer content={previewArticle.content} />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setPreviewArticle(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
