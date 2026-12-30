import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import { auth, db } from '../firebase-config';
import logo from '../assets/Logo.png';
import { 
    Trash2, 
    Edit, 
    Plus, 
    X, 
    Users, 
    Calendar, 
    Link as LinkIcon, 
    ChevronDown, 
    AlertCircle, 
    Check, 
    Upload, 
    Loader2, 
    Trophy, 
    Clock, 
    RefreshCw, 
    Zap, 
    Coins, 
    Swords, 
    Sparkles, 
    Lock, 
    Key, 
    Mail, 
    Eye, 
    EyeOff, 
    LogOut,
    ShieldCheck,
    KeyRound,
    Newspaper
} from 'lucide-react';
import BackButton from '../components/BackButton';
import AdminArticlesSection from '../components/AdminArticlesSection';
import axios from 'axios';
import { RANKED_TIERS, getRankedTierBadgeClass, previewRankedMatchPoints } from '../utils/rankedScoring';

const AdminDashboard = () => {
    const location = useLocation();
    const navigate = useNavigate();

    // Authorization & Gate State
    const [isAuthorized, setIsAuthorized] = useState(false);
    const [authChecking, setAuthChecking] = useState(true);
    const [authMethod, setAuthMethod] = useState('passcode'); // 'passcode' | 'credentials'
    const [passcodeKey, setPasscodeKey] = useState('');
    const [adminEmail, setAdminEmail] = useState('r7esports@gmail.com');
    const [adminPassword, setAdminPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [authSubmitting, setAuthSubmitting] = useState(false);
    const [authErrorMessage, setAuthErrorMessage] = useState('');
    const [resetSending, setResetSending] = useState(false);
    const [resetMessage, setResetMessage] = useState('');

    // In-App Change Password Modal State
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [passwordModalSubmitting, setPasswordModalSubmitting] = useState(false);
    const [passwordModalError, setPasswordModalError] = useState('');
    const [passwordModalSuccess, setPasswordModalSuccess] = useState('');

    // Tournament Management State
    const [tournamentName, setTournamentName] = useState('');
    const [description, setDescription] = useState('');
    const [thumbnailURL, setThumbnailURL] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [slots, setSlots] = useState('');
    const [discordlink, setDiscordLink] = useState('');
    const [type, setType] = useState('1v1');
    const [category, setCategory] = useState('trophy'); // 'trophy' | 'ranked'
    const [categoryManuallySelected, setCategoryManuallySelected] = useState(false);
    const [switchingCategory, setSwitchingCategory] = useState(false);
    const [prizePool, setPrizePool] = useState('');
    const [startsAt, setStartsAt] = useState('');
    const [endsAt, setEndsAt] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [isSavingTournament, setIsSavingTournament] = useState(false);
    const [tournamentError, setTournamentError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [tournaments, setTournaments] = useState([]);
    const [selectedTournament, setSelectedTournament] = useState(null);
    const [showTournamentList, setShowTournamentList] = useState(false);
    const [teams, setTeams] = useState({});
    const [leaderboards, setLeaderboards] = useState({});
    const [isEditing, setIsEditing] = useState(false);
    const [editingId, setEditingId] = useState(null);

    // Admin Tab Switcher: 'tournaments' | 'articles'
    const [activeAdminTab, setActiveAdminTab] = useState('tournaments');

    // Syncing State
    const [syncingPlayer, setSyncingPlayer] = useState(null);
    const [syncStatusMsg, setSyncStatusMsg] = useState('');

    // Player Match History Modal State
    const [historyPlayer, setHistoryPlayer] = useState(null);
    const [playerMatches, setPlayerMatches] = useState([]);
    const [loadingMatches, setLoadingMatches] = useState(false);
    const [historyError, setHistoryError] = useState('');

    // Ranked Admin Match & Verification Controls State
    const [showRankedMatchModal, setShowRankedMatchModal] = useState(false);
    const [rankedForm, setRankedForm] = useState({
        playerTag: '',
        result: 'Win',
        rankBeforeMatch: 'Silver',
        matchTimestamp: '',
        brawlerName: '',
        gameMode: 'Ranked',
        note: ''
    });
    const [editingRankedMatch, setEditingRankedMatch] = useState(null);
    const [rankedActionLoading, setRankedActionLoading] = useState(false);
    const [rankedActionError, setRankedActionError] = useState('');
    const [verifyingTag, setVerifyingTag] = useState(null);
    const [manualVerifyRank, setManualVerifyRank] = useState('Silver');

    const CLOUDINARY_UPLOAD_PRESET = "R7Esports"; 
    const CLOUDINARY_CLOUD_NAME = "dihawgvdz";

    const fetchTournaments = useCallback(async () => {
        try {
            const tournamentsSnapshot = await db.collection('tournaments').get();
            const tournamentsData = tournamentsSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
            }));
            setTournaments(tournamentsData);
        } catch (error) {
            console.error('Error fetching tournaments: ', error);
        }
    }, []);

    // Helper: scrub sensitive URL params from history
    const scrubUrlParams = () => {
        if (window.history.replaceState) {
            const cleanUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
            window.history.replaceState({ path: cleanUrl }, '', cleanUrl);
        }
    };

    // Server-verified Passcode Login
    const handlePasscodeLogin = useCallback(async (keyToVerify) => {
        const key = keyToVerify || passcodeKey;
        if (!key || !key.trim()) {
            setAuthErrorMessage('Please enter the Admin Passcode Key');
            return;
        }

        setAuthSubmitting(true);
        setAuthErrorMessage('');

        try {
            const res = await axios.post('/api/admin/auth', { secretKey: key.trim() });
            if (res.data && res.data.success) {
                // Securely sign in to Firebase Auth using server-provided auth credential if matching
                if (res.data.authPayload && (!auth.currentUser || auth.currentUser.email !== res.data.email)) {
                    try {
                        const rawPassword = window.atob(res.data.authPayload);
                        await auth.signInWithEmailAndPassword(res.data.email, rawPassword);
                    } catch (fbErr) {
                        console.warn('Note: Using server-verified admin session token.');
                    }
                }
                sessionStorage.setItem('r7_admin_token', res.data.sessionToken);
                scrubUrlParams();
                setIsAuthorized(true);
                fetchTournaments();
            } else {
                setAuthErrorMessage('Invalid Admin Passcode Key.');
            }
        } catch (err) {
            console.error('Server Passcode Verification Failed:', err);
            setAuthErrorMessage(err.response?.data?.error || 'Invalid Admin Passcode Key. Access denied.');
        } finally {
            setAuthSubmitting(false);
            setAuthChecking(false);
        }
    }, [passcodeKey, fetchTournaments]);

    // Initial Auth Verification Check
    useEffect(() => {
        const queryParams = new URLSearchParams(location.search);
        const urlKey = queryParams.get('key');

        const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
            if (currentUser && currentUser.email && currentUser.email.toLowerCase() === 'r7esports@gmail.com') {
                setIsAuthorized(true);
                setAuthChecking(false);
                fetchTournaments();
                return;
            }

            if (urlKey) {
                await handlePasscodeLogin(urlKey);
            } else {
                const savedToken = sessionStorage.getItem('r7_admin_token');
                if (savedToken) {
                    try {
                        const verifyRes = await axios.post('/api/admin/auth', { 
                            action: 'verify_token', 
                            token: savedToken 
                        });
                        if (verifyRes.data?.valid) {
                            setIsAuthorized(true);
                            fetchTournaments();
                        } else {
                            sessionStorage.removeItem('r7_admin_token');
                        }
                    } catch {
                        sessionStorage.removeItem('r7_admin_token');
                    }
                }
                setAuthChecking(false);
            }
        });

        return () => unsubscribe();
    }, [location.search, handlePasscodeLogin, fetchTournaments]);

    // Email & Password Login Handler
    const handleCredentialsLogin = async (e) => {
        e.preventDefault();
        if (!adminEmail || !adminPassword) {
            setAuthErrorMessage('Please enter both admin email and password');
            return;
        }

        setAuthSubmitting(true);
        setAuthErrorMessage('');

        try {
            const userCred = await auth.signInWithEmailAndPassword(adminEmail.trim(), adminPassword);
            if (userCred.user && userCred.user.email?.toLowerCase() === 'r7esports@gmail.com') {
                setIsAuthorized(true);
                scrubUrlParams();
                fetchTournaments();
            } else {
                await auth.signOut();
                setAuthErrorMessage('This account is not authorized as an R7 Admin.');
            }
        } catch (err) {
            console.error('Firebase Auth Failed:', err);
            setAuthErrorMessage(err.message || 'Authentication failed. Please verify credentials.');
        } finally {
            setAuthSubmitting(false);
        }
    };

    // Send Password Reset Email Trigger
    const handleSendPasswordReset = async () => {
        if (!adminEmail) {
            setAuthErrorMessage('Please enter your admin email first.');
            return;
        }
        setResetSending(true);
        setResetMessage('');
        setAuthErrorMessage('');
        try {
            await auth.sendPasswordResetEmail(adminEmail.trim());
            setResetMessage(`Reset link successfully sent to ${adminEmail}! Check your inbox.`);
        } catch (err) {
            setAuthErrorMessage(err.message || 'Failed to send password reset email.');
        } finally {
            setResetSending(false);
        }
    };

    // In-App Change Password Handler
    const handleChangePasswordSubmit = async (e) => {
        e.preventDefault();
        if (!newPassword || newPassword.length < 8) {
            setPasswordModalError('New password must be at least 8 characters long.');
            return;
        }
        if (newPassword !== confirmNewPassword) {
            setPasswordModalError('New passwords do not match. Please verify.');
            return;
        }

        setPasswordModalSubmitting(true);
        setPasswordModalError('');
        setPasswordModalSuccess('');

        try {
            const user = auth.currentUser;
            if (!user) {
                throw new Error('No active admin session found. Please sign in again.');
            }

            // Re-authenticate if current password is provided (prevents auth/requires-recent-login)
            if (currentPassword) {
                const cred = firebase.auth.EmailAuthProvider.credential(user.email, currentPassword);
                await user.reauthenticateWithCredential(cred);
            }

            await user.updatePassword(newPassword);
            setPasswordModalSuccess('🎉 Admin password successfully changed!');
            setCurrentPassword('');
            setNewPassword('');
            setConfirmNewPassword('');
            setTimeout(() => {
                setShowPasswordModal(false);
                setPasswordModalSuccess('');
            }, 3000);
        } catch (err) {
            console.error('Change password failed:', err);
            if (err.code === 'auth/requires-recent-login') {
                setPasswordModalError('Security confirmation required: Please enter your current password above.');
            } else {
                setPasswordModalError(err.message || 'Failed to update password.');
            }
        } finally {
            setPasswordModalSubmitting(false);
        }
    };

    // Admin Logout Handler
    const handleSignOut = async () => {
        try {
            await auth.signOut();
            sessionStorage.removeItem('r7_admin_token');
            setIsAuthorized(false);
            setPasscodeKey('');
            setAdminPassword('');
            setSelectedTournament(null);
            setShowForm(false);
            scrubUrlParams();
        } catch (e) {
            console.error('Logout error:', e);
        }
    };

    // Date formatting helper for <input type="datetime-local" />
    const formatDateForInput = (val) => {
        if (!val) return '';
        try {
            const d = val.toDate ? val.toDate() : new Date(val);
            if (isNaN(d.getTime())) return '';
            const pad = (n) => String(n).padStart(2, '0');
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        } catch {
            return '';
        }
    };

    // Date display helper
    const formatDisplayDate = (val) => {
        if (!val) return 'Schedule not set';
        try {
            const d = val.toDate ? val.toDate() : new Date(val);
            if (isNaN(d.getTime())) return 'Schedule not set';
            return d.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return 'Schedule not set';
        }
    };

    // Helper: Determine tournament status
    const getTournamentStatus = (startVal, endVal) => {
        if (!startVal && !endVal) {
            return { label: 'No Schedule', color: 'bg-gray-700/60 text-gray-300 border-gray-600', dot: 'bg-gray-400' };
        }
        const now = new Date();
        const start = startVal ? (startVal.toDate ? startVal.toDate() : new Date(startVal)) : null;
        const end = endVal ? (endVal.toDate ? endVal.toDate() : new Date(endVal)) : null;

        if (start && now < start) {
            return { label: 'Upcoming', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40', dot: 'bg-amber-400' };
        }
        if (end && now > end) {
            return { label: 'Ended', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40', dot: 'bg-rose-400' };
        }
        return { label: 'Live Now', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', dot: 'bg-emerald-400 animate-pulse' };
    };

    // Quick duration preset applicator
    const applyDurationPreset = (hours) => {
        const now = new Date();
        const start = startsAt ? new Date(startsAt) : now;
        const end = new Date(start.getTime() + hours * 60 * 60 * 1000);
        if (!startsAt) {
            setStartsAt(formatDateForInput(start));
        }
        setEndsAt(formatDateForInput(end));
    };

    const setStartToNow = () => {
        setStartsAt(formatDateForInput(new Date()));
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsUploading(true);
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

        try {
            const response = await fetch(
                `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
                { method: 'POST', body: formData }
            );
            const data = await response.json();
            setThumbnailURL(data.secure_url); 
            setIsUploading(false);
        } catch (error) {
            console.error('Upload failed:', error);
            setIsUploading(false);
            alert("Image upload failed. Please try again.");
        }
    };

    const toggleForm = () => {
        setShowForm(!showForm);
        if (!showForm) resetForm();
    };

    const resetForm = () => {
        setTournamentName('');
        setDescription('');
        setThumbnailURL('');
        setSlots('');
        setDiscordLink('');
        setType('1v1');
        setCategory('trophy');
        setCategoryManuallySelected(false);
        setPrizePool('');
        setStartsAt('');
        setEndsAt('');
        setIsEditing(false);
        setEditingId(null);
        setTournamentError('');
    };

    const handleEditTournament = (tournament) => {
        setTournamentName(tournament.name || '');
        setDescription(tournament.description || '');
        setThumbnailURL(tournament.thumbnail || '');
        setSlots(tournament.slots || '');
        setDiscordLink(tournament.discordlink || '');
        setType(tournament.type || '1v1');
        setCategory(tournament.category || 'trophy');
        setCategoryManuallySelected(true);
        setPrizePool(tournament.prizePool !== undefined ? tournament.prizePool : '');
        setStartsAt(formatDateForInput(tournament.startsAt));
        setEndsAt(formatDateForInput(tournament.endsAt));
        setIsEditing(true);
        setEditingId(tournament.id);
        setShowForm(true);
        setSelectedTournament(null);
    };

    const getAdminCredentials = async () => {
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
    };

    const handleDeleteTournament = async (tournamentId) => {
        if (window.confirm('Are you sure you want to delete this tournament?')) {
            setTournamentError('');
            try {
                const creds = await getAdminCredentials();
                const res = await axios.post('/api/tournaments/manage', {
                    action: 'delete',
                    token: creds.token,
                    id: tournamentId
                }, {
                    headers: creds.headers
                });
                if (res.data?.success) {
                    setSuccessMessage('Tournament deleted successfully');
                    fetchTournaments();
                    setSelectedTournament(null);
                    setTimeout(() => setSuccessMessage(''), 5000);
                }
            } catch (error) {
                console.error('Error deleting tournament: ', error);
                const msg = error.response?.data?.error || error.message || 'Failed to delete tournament';
                setTournamentError(msg);
                alert('Error deleting tournament: ' + msg);
            }
        }
    };    

    const handleSubmit = async (e) => {
        e.preventDefault();
        setTournamentError('');

        if (!thumbnailURL) {
            alert("Please upload a thumbnail first.");
            return;
        }

        const toIsoSafe = (val) => {
            if (!val) return null;
            const d = new Date(val);
            return isNaN(d.getTime()) ? null : d.toISOString();
        };

        setIsSavingTournament(true);
        try {
            const tournamentData = {
                name: tournamentName.trim(),
                description: description.trim(),
                thumbnail: thumbnailURL,
                slots: Number(slots) || 0,
                discordlink: discordlink.trim(),
                type,
                category: category || 'trophy',
                prizePool: Number(prizePool) || 0,
                startsAt: toIsoSafe(startsAt),
                endsAt: toIsoSafe(endsAt)
            };

            const creds = await getAdminCredentials();
            const res = await axios.post('/api/tournaments/manage', {
                action: 'save',
                token: creds.token,
                id: isEditing ? editingId : undefined,
                tournamentData
            }, {
                headers: creds.headers
            });

            if (res.data?.success) {
                setSuccessMessage(isEditing ? 'Tournament updated successfully' : 'Tournament published successfully');
                resetForm();
                setShowForm(false);
                fetchTournaments();
                setTimeout(() => setSuccessMessage(''), 5000);
            }
        } catch (error) {
            console.error('Error saving tournament: ', error);
            const msg = error.response?.data?.error || error.message || 'Failed to publish tournament';
            setTournamentError(msg);
            alert('Error saving tournament: ' + msg);
        } finally {
            setIsSavingTournament(false);
        }
    };

    const handleQuickSwitchCategory = async (tournament, nextCategory) => {
        if (!tournament?.id || switchingCategory) return;
        setSwitchingCategory(true);
        setTournamentError('');

        const toIsoSafe = (val) => {
            if (!val) return null;
            if (typeof val?.toDate === 'function') return val.toDate().toISOString();
            if (val?.seconds) return new Date(val.seconds * 1000).toISOString();
            const d = new Date(val);
            return isNaN(d.getTime()) ? null : d.toISOString();
        };

        try {
            const creds = await getAdminCredentials();
            const tournamentData = {
                name: tournament.name || '',
                description: tournament.description || '',
                thumbnail: tournament.thumbnail || '',
                slots: Number(tournament.slots) || 0,
                discordlink: tournament.discordlink || '',
                type: tournament.type || '1v1',
                category: nextCategory,
                prizePool: Number(tournament.prizePool) || 0,
                startsAt: toIsoSafe(tournament.startsAt),
                endsAt: toIsoSafe(tournament.endsAt)
            };

            const res = await axios.post('/api/tournaments/manage', {
                action: 'save',
                token: creds.token,
                id: tournament.id,
                tournamentData
            }, {
                headers: creds.headers
            });

            if (res.data?.success) {
                setSelectedTournament(prev => (prev && prev.id === tournament.id ? { ...prev, category: nextCategory } : prev));
                setSuccessMessage(`Switched "${tournament.name}" to ${nextCategory === 'ranked' ? 'Ranked Mode' : 'Trophy Ladder'} scoring.`);
                fetchTournaments();
                fetchLeaderboard(tournament.id);
                setTimeout(() => setSuccessMessage(''), 5000);
            }
        } catch (error) {
            console.error('Error switching tournament category: ', error);
            const msg = error.response?.data?.error || error.message || 'Failed to update tournament category';
            setTournamentError(msg);
            alert('Error switching category: ' + msg);
        } finally {
            setSwitchingCategory(false);
        }
    };

    const fetchTeams = async (tournamentId) => {
        try {
            const teamsSnapshot = await db.collection('tournaments').doc(tournamentId).collection('teams').get();
            const teamsData = teamsSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
            }));
            setTeams(prev => ({ ...prev, [tournamentId]: teamsData }));
        } catch (error) {
            console.error('Error fetching teams: ', error);
        }
    };

    const fetchLeaderboard = async (tournamentId) => {
        try {
            const [tourneySnap, lbSnapshot, teamsSnapshot] = await Promise.all([
                db.collection('tournaments').doc(tournamentId).get(),
                db.collection('tournaments').doc(tournamentId).collection('leaderboard').get(),
                db.collection('tournaments').doc(tournamentId).collection('teams').get()
            ]);

            const isRankedTourney = tourneySnap.exists && tourneySnap.data()?.category === 'ranked';
            const playerMap = new Map();
            const keysByTag = new Map();

            // 1. First populate with all registered teams (ensures every player exists with 0 pts)
            teamsSnapshot.docs.forEach(doc => {
                const data = doc.data();
                const rawTag = data.playerTag || data.player1Id || '';
                const cleanTag = rawTag.toUpperCase().replace(/[^0-9A-Z]/g, '');
                if (!cleanTag) return;
                const entryKey = doc.id || cleanTag;
                playerMap.set(entryKey, {
                    id: entryKey,
                    cleanTag,
                    playerTag: '#' + cleanTag,
                    discordUsername: data.discordUsername || null,
                    discordId: data.discordId || null,
                    teamName: data.teamName || null,
                    brawlStarsName: data.brawlStarsName || null,
                    playerName: data.discordUsername || data.teamName || data.brawlStarsName || ('#' + cleanTag),
                    totalScore: 0,
                    totalTrophiesGained: 0,
                    totalTrophiesLost: 0,
                    rankedWins: 0,
                    rankedLosses: 0,
                    currentRankedTier: null,
                    currentRankedLabel: null,
                    rankVerified: false,
                    eligibleBattlesCount: 0,
                    matchesPlayed: 0
                });
                const list = keysByTag.get(cleanTag) || [];
                list.push(entryKey);
                keysByTag.set(cleanTag, list);
            });

            // 2. Overlay scores from leaderboard
            lbSnapshot.docs.forEach(doc => {
                const data = doc.data();
                const rawTag = data.playerTag || doc.id || '';
                const cleanTag = rawTag.toUpperCase().replace(/[^0-9A-Z]/g, '');
                if (!cleanTag) return;
                const score = typeof data.totalScore === 'number' ? data.totalScore : parseInt(data.totalScore || 0, 10);
                const matches = typeof data.matchesPlayed === 'number' ? data.matchesPlayed : parseInt(data.matchesPlayed || 0, 10);
                const matchingKeys = keysByTag.get(cleanTag) || [];
                if (
                    teamsSnapshot.size > 0 &&
                    matchingKeys.length === 0 &&
                    (isNaN(score) || score === 0) &&
                    (isNaN(matches) || matches === 0)
                ) {
                    return;
                }
                let targetKey = cleanTag;
                if (matchingKeys.length > 0) {
                    targetKey = matchingKeys.find((k) => {
                        const item = playerMap.get(k);
                        if (!item) return false;
                        if (data.playerId && item.id === data.playerId) return true;
                        if (data.discordId && item.discordId === data.discordId) return true;
                        if (data.discordUsername && item.discordUsername === data.discordUsername) return true;
                        return false;
                    }) || matchingKeys[0];
                }
                const existing = playerMap.get(targetKey) || {
                    id: doc.id,
                    cleanTag,
                    playerTag: '#' + cleanTag,
                    totalScore: 0,
                    rankedWins: 0,
                    rankedLosses: 0,
                    currentRankedTier: null,
                    currentRankedLabel: null,
                    rankVerified: false,
                    matchesPlayed: 0
                };
                const discordName = (existing.discordUsername && !existing.discordUsername.startsWith('#'))
                    ? existing.discordUsername
                    : (data.discordUsername && !data.discordUsername.startsWith('#') ? data.discordUsername : null);

                playerMap.set(targetKey, {
                    ...existing,
                    ...data,
                    id: existing.id,
                    cleanTag,
                    playerTag: '#' + cleanTag,
                    discordUsername: discordName,
                    discordId: existing.discordId || data.discordId,
                    totalScore: isNaN(score) ? 0 : score,
                    totalTrophiesGained: Number(data.totalTrophiesGained) || 0,
                    totalTrophiesLost: Number(data.totalTrophiesLost) || 0,
                    rankedWins: Number(data.rankedWins) || 0,
                    rankedLosses: Number(data.rankedLosses) || 0,
                    currentRankedTier: data.currentRankedTier || existing.currentRankedTier || null,
                    currentRankedLabel: data.currentRankedLabel || existing.currentRankedLabel || null,
                    rankVerified: Boolean(data.rankVerified ?? existing.rankVerified),
                    eligibleBattlesCount: Number(data.eligibleBattlesCount) || (isNaN(matches) ? 0 : matches),
                    matchesPlayed: isNaN(matches) ? 0 : matches
                });
            });

            // 3. Backfill any remaining missing Discord usernames from `users` collection
            const missingTagsSet = new Set();
            playerMap.forEach((p) => {
                if ((!p.discordUsername || String(p.discordUsername).startsWith('#')) && p.cleanTag) {
                    missingTagsSet.add(p.cleanTag);
                }
            });
            const missingTags = Array.from(missingTagsSet);
            if (missingTags.length > 0) {
                const candidates = [];
                missingTags.forEach(cTag => candidates.push('#' + cTag, cTag));
                for (let i = 0; i < candidates.length; i += 10) {
                    const chunk = candidates.slice(i, i + 10);
                    try {
                        const uSnap = await db.collection('users').where('brawlStarsTag', 'in', chunk).get();
                        uSnap.forEach(uDoc => {
                            const uData = uDoc.data() || {};
                            const cTag = (uData.brawlStarsTag || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
                            const targetKeys = keysByTag.get(cTag) || [cTag];
                            targetKeys.forEach((tk) => {
                                const entry = playerMap.get(tk);
                                if (entry) {
                                    const resolvedDiscordId = uData.discordId || (uDoc.id.startsWith('discord:') ? uDoc.id.slice(8) : null);
                                    if (uData.username && !String(uData.username).startsWith('#') && (!entry.discordUsername || String(entry.discordUsername).startsWith('#'))) {
                                        entry.discordUsername = uData.username;
                                    }
                                    if (!entry.discordId && resolvedDiscordId) {
                                        entry.discordId = resolvedDiscordId;
                                    }
                                }
                            });
                        });
                    } catch (e) {
                        console.error('Admin users lookup warning:', e);
                    }
                }
            }

            const merged = Array.from(playerMap.values()).sort((a, b) => {
                if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
                if (isRankedTourney && (b.rankedWins || 0) !== (a.rankedWins || 0)) {
                    return (b.rankedWins || 0) - (a.rankedWins || 0);
                }
                if (b.matchesPlayed !== a.matchesPlayed) return b.matchesPlayed - a.matchesPlayed;
                return (a.cleanTag || '').localeCompare(b.cleanTag || '');
            });

            setLeaderboards(prev => ({ ...prev, [tournamentId]: merged }));
        } catch (error) {
            console.error('Error fetching leaderboard: ', error);
        }
    };

    const handleManageTournaments = () => {
        setShowTournamentList(!showTournamentList);
        setSelectedTournament(null);
    };

    const handleTournamentClick = async (tournament) => {
        setSelectedTournament(tournament);
        await Promise.all([
            fetchTeams(tournament.id),
            fetchLeaderboard(tournament.id)
        ]);
    };

    const getAdminPlayerDisplayName = (player) => {
        if (!player) return 'Player';
        if (player.discordUsername && !player.discordUsername.startsWith('#')) {
            return player.discordUsername;
        }
        const cleanTag = (player.playerTag || player.id || player.cleanTag || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
        const currentTeams = selectedTournament ? (teams[selectedTournament.id] || []) : [];
        const matched = currentTeams.find(t => {
            const tTag = (t.playerTag || t.player1Id || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
            return tTag === cleanTag;
        });
        if (matched && matched.discordUsername && !matched.discordUsername.startsWith('#')) {
            return matched.discordUsername;
        }
        if (player.discordId) return player.discordId;
        if (matched?.discordId) return matched.discordId;
        if (matched && matched.teamName && !matched.teamName.startsWith('#')) {
            return matched.teamName;
        }
        if (player.teamName && !player.teamName.startsWith('#')) return player.teamName;
        if (player.brawlStarsName && !player.brawlStarsName.startsWith('#')) return player.brawlStarsName;
        if (player.playerName && player.playerName !== player.playerTag && !player.playerName.startsWith('#')) {
            return player.playerName;
        }
        return player.playerTag || 'Player';
    };

    // Force Sync an Individual Player's Matches
    const handleForceSyncPlayer = async (tournamentId, playerTag) => {
        if (!tournamentId || !playerTag) return;
        setSyncingPlayer(playerTag);
        setSyncStatusMsg(`Syncing ${playerTag}...`);

        try {
            const res = await axios.post('/api/brawlstars/sync', {
                tournamentId,
                playerTag
            });
            const pts = res.data.pointsAdded || 0;
            const newM = res.data.newMatchesFound || 0;
            setSuccessMessage(`Synced ${playerTag}: +${pts} pts from ${newM} new matches!`);
            await fetchLeaderboard(tournamentId);
        } catch (err) {
            console.error('Sync failed:', err);
            alert(`Failed to sync ${playerTag}: ${err.response?.data?.error || err.message}`);
        } finally {
            setSyncingPlayer(null);
            setSyncStatusMsg('');
            setTimeout(() => setSuccessMessage(''), 5000);
        }
    };

    // Force Sync All Registered Players
    const handleForceSyncAll = async (tournamentId) => {
        const currentLb = leaderboards[tournamentId] || [];
        if (currentLb.length === 0) {
            alert('No registered players found in the tournament leaderboard to sync.');
            return;
        }

        setSyncingPlayer('ALL');
        let totalNewMatches = 0;
        let totalPtsAdded = 0;

        for (let i = 0; i < currentLb.length; i++) {
            const p = currentLb[i];
            const tag = p.playerTag || p.id;
            setSyncStatusMsg(`Syncing player ${i + 1} of ${currentLb.length} (${tag})...`);
            try {
                const res = await axios.post('/api/brawlstars/sync', {
                    tournamentId,
                    playerTag: tag
                });
                if (res.data?.newMatchesFound > 0) {
                    totalNewMatches += res.data.newMatchesFound;
                    totalPtsAdded += (res.data.pointsAdded || 0);
                }
            } catch (err) {
                console.error(`Sync error for ${tag}:`, err);
            }
        }

        await fetchLeaderboard(tournamentId);
        setSyncingPlayer(null);
        setSyncStatusMsg('');
        setSuccessMessage(`✅ Force sync complete! ${currentLb.length} players updated (+${totalPtsAdded} pts, ${totalNewMatches} new matches)`);
        setTimeout(() => setSuccessMessage(''), 6000);
    };

    // Format Battle Timestamp from Supercell YYYYMMDDTHHMMSS.000Z format
    const formatBattleTime = (timeStr) => {
        if (!timeStr) return 'N/A';
        const match = timeStr.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);
        if (!match) return timeStr;
        const d = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5], +match[6]));
        return d.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    };

    // Fetch All Match History for a Given Player in the Selected Tournament
    const fetchPlayerMatchHistory = async (tournamentId, player) => {
        if (!tournamentId || !player) return;
        setHistoryPlayer(player);
        setLoadingMatches(true);
        setHistoryError('');
        setPlayerMatches([]);

        const rawTag = player.playerTag || player.player1Id || player.id || '';
        const cleanTag = rawTag.toUpperCase().replace(/[^0-9A-Z]/g, '');
        const canonicalTag = cleanTag.replace(/O/g, '0');

        try {
            const snap = await db
                .collection('tournaments')
                .doc(tournamentId)
                .collection('battle_logs')
                .get();

            const matches = [];
            snap.forEach(doc => {
                const data = doc.data();
                const pTag = (data.playerTag || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0');
                if (pTag === canonicalTag || doc.id.startsWith(cleanTag + '_') || doc.id.startsWith(canonicalTag + '_')) {
                    matches.push({
                        id: doc.id,
                        ...data,
                        score: typeof data.score === 'number' ? data.score : parseInt(data.score || 0, 10)
                    });
                }
            });

            // Sort reverse chronological: most recent matches first
            matches.sort((a, b) => {
                const timeA = a.battleTime || '';
                const timeB = b.battleTime || '';
                if (timeB !== timeA) return timeB.localeCompare(timeA);
                const recA = a.recordedAt?.seconds || 0;
                const recB = b.recordedAt?.seconds || 0;
                return recB - recA;
            });

            setPlayerMatches(matches);
        } catch (err) {
            console.error('Error fetching player match history:', err);
            setHistoryError('Failed to load match history: ' + (err.message || 'Unknown error'));
        } finally {
            setLoadingMatches(false);
        }
    };

    // Handle Quick Sync from within the Match History Modal
    const handleSyncHistoryPlayer = async () => {
        if (!selectedTournament || !historyPlayer) return;
        const tag = historyPlayer.playerTag || historyPlayer.id;
        await handleForceSyncPlayer(selectedTournament.id, tag);
        await fetchPlayerMatchHistory(selectedTournament.id, historyPlayer);
    };

    const formatLocalDatetimeValue = (dateInput) => {
        const d = dateInput ? new Date(dateInput) : new Date();
        if (isNaN(d.getTime())) return '';
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    const openAddRankedMatchModal = (player = null) => {
        setEditingRankedMatch(null);
        setRankedActionError('');
        setRankedForm({
            playerTag: player?.playerTag || player?.id || '',
            result: 'Win',
            rankBeforeMatch: player?.currentRankedTier || 'Silver',
            matchTimestamp: formatLocalDatetimeValue(new Date()),
            brawlerName: '',
            gameMode: 'Ranked',
            note: ''
        });
        setShowRankedMatchModal(true);
    };

    const openEditRankedMatchModal = (match) => {
        if (!match) return;
        setEditingRankedMatch(match);
        setRankedActionError('');
        setRankedForm({
            playerTag: match.playerTag || historyPlayer?.playerTag || '',
            result: match.matchResult || ((match.result || '').toLowerCase() === 'victory' ? 'Win' : 'Loss'),
            rankBeforeMatch: match.rankBeforeMatch || match.rankBeforeLabel || 'Silver',
            matchTimestamp: formatLocalDatetimeValue(match.matchTimestamp || match.battleTime),
            brawlerName: match.brawlerName || '',
            gameMode: match.gameMode || 'Ranked',
            note: match.note || ''
        });
        setShowRankedMatchModal(true);
    };

    const handleSaveRankedMatch = async (e) => {
        e.preventDefault();
        if (!selectedTournament) return;
        setRankedActionLoading(true);
        setRankedActionError('');

        try {
            const creds = await getAdminCredentials();
            const isoTs = rankedForm.matchTimestamp
                ? new Date(rankedForm.matchTimestamp).toISOString()
                : new Date().toISOString();

            const payload = editingRankedMatch
                ? {
                    action: 'update_match',
                    token: creds.token,
                    tournamentId: selectedTournament.id,
                    matchId: editingRankedMatch.id,
                    playerTag: rankedForm.playerTag,
                    matchData: {
                        result: rankedForm.result,
                        rankBeforeMatch: rankedForm.rankBeforeMatch,
                        matchTimestamp: isoTs,
                        brawlerName: rankedForm.brawlerName,
                        gameMode: rankedForm.gameMode,
                        note: rankedForm.note
                    }
                }
                : {
                    action: 'add_match',
                    token: creds.token,
                    tournamentId: selectedTournament.id,
                    playerTag: rankedForm.playerTag,
                    matchData: {
                        result: rankedForm.result,
                        rankBeforeMatch: rankedForm.rankBeforeMatch,
                        matchTimestamp: isoTs,
                        brawlerName: rankedForm.brawlerName,
                        gameMode: rankedForm.gameMode,
                        note: rankedForm.note
                    }
                };

            const res = await axios.post('/api/tournaments/ranked-manage', payload, { headers: creds.headers });
            setShowRankedMatchModal(false);
            setEditingRankedMatch(null);
            setSuccessMessage(res.data?.message || 'Ranked match saved and leaderboard updated');
            setTimeout(() => setSuccessMessage(''), 5000);

            await fetchLeaderboard(selectedTournament.id);
            if (historyPlayer) {
                const updatedPlayer = res.data?.leaderboard ? { ...historyPlayer, ...res.data.leaderboard } : historyPlayer;
                setHistoryPlayer(updatedPlayer);
                await fetchPlayerMatchHistory(selectedTournament.id, updatedPlayer);
            }
        } catch (err) {
            setRankedActionError(err.response?.data?.error || err.message || 'Failed to save Ranked match');
        } finally {
            setRankedActionLoading(false);
        }
    };

    const handleDeleteRankedMatch = async (match) => {
        if (!selectedTournament || !match?.id) return;
        if (!window.confirm('Delete this match entry? The player leaderboard score will be recalculated immediately.')) return;
        try {
            const creds = await getAdminCredentials();
            const res = await axios.post('/api/tournaments/ranked-manage', {
                action: 'delete_match',
                token: creds.token,
                tournamentId: selectedTournament.id,
                matchId: match.id,
                playerTag: match.playerTag || historyPlayer?.playerTag
            }, { headers: creds.headers });
            setSuccessMessage(res.data?.message || 'Match deleted and score recalculated');
            setTimeout(() => setSuccessMessage(''), 5000);
            await fetchLeaderboard(selectedTournament.id);
            if (historyPlayer) {
                const updatedPlayer = res.data?.leaderboard ? { ...historyPlayer, ...res.data.leaderboard } : historyPlayer;
                setHistoryPlayer(updatedPlayer);
                await fetchPlayerMatchHistory(selectedTournament.id, updatedPlayer);
            }
        } catch (err) {
            alert('Failed to delete match: ' + (err.response?.data?.error || err.message));
        }
    };

    const handleToggleExcludeRankedMatch = async (match) => {
        if (!selectedTournament || !match?.id) return;
        try {
            const creds = await getAdminCredentials();
            const nextExcluded = !match.isExcluded;
            const res = await axios.post('/api/tournaments/ranked-manage', {
                action: 'update_match',
                token: creds.token,
                tournamentId: selectedTournament.id,
                matchId: match.id,
                playerTag: match.playerTag || historyPlayer?.playerTag,
                matchData: {
                    isExcluded: nextExcluded,
                    exclusionReason: nextExcluded ? 'Excluded by admin' : null
                }
            }, { headers: creds.headers });
            setSuccessMessage(res.data?.message || 'Match exclusion updated');
            setTimeout(() => setSuccessMessage(''), 5000);
            await fetchLeaderboard(selectedTournament.id);
            if (historyPlayer) {
                const updatedPlayer = res.data?.leaderboard ? { ...historyPlayer, ...res.data.leaderboard } : historyPlayer;
                setHistoryPlayer(updatedPlayer);
                await fetchPlayerMatchHistory(selectedTournament.id, updatedPlayer);
            }
        } catch (err) {
            alert('Failed to update match: ' + (err.response?.data?.error || err.message));
        }
    };

    const handleVerifyPlayerRank = async (player, verifySource = 'api', manualTier = null) => {
        if (!selectedTournament || !player) return;
        const tag = player.playerTag || player.id;
        setVerifyingTag(tag);
        try {
            const creds = await getAdminCredentials();
            const res = await axios.post('/api/tournaments/ranked-manage', {
                action: 'verify_rank',
                token: creds.token,
                tournamentId: selectedTournament.id,
                playerTag: tag,
                verifySource,
                rankTier: verifySource === 'manual' ? (manualTier || manualVerifyRank) : undefined
            }, { headers: creds.headers });
            setSuccessMessage(res.data?.message || `Verified rank for ${tag}`);
            setTimeout(() => setSuccessMessage(''), 5000);
            await fetchLeaderboard(selectedTournament.id);
            if (historyPlayer && (historyPlayer.playerTag === player.playerTag || historyPlayer.cleanTag === player.cleanTag)) {
                setHistoryPlayer(prev => prev ? { ...prev, ...(res.data?.leaderboard || {}) } : prev);
            }
        } catch (err) {
            alert('Rank verification failed: ' + (err.response?.data?.error || err.message));
        } finally {
            setVerifyingTag(null);
        }
    };

    // =========================================================================
    // RENDER: Loading State
    // =========================================================================
    if (authChecking) {
        return (
            <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center text-white px-4">
                <Loader2 size={40} className="animate-spin text-yellow-500 mb-4" />
                <p className="text-gray-400 font-semibold text-sm">Verifying Admin Authorization...</p>
            </div>
        );
    }

    // =========================================================================
    // RENDER: Dual-Method Admin Authentication Gateway (If Not Authorized)
    // =========================================================================
    if (!isAuthorized) {
        return (
            <div className="min-h-screen bg-gradient-to-b from-gray-950 via-gray-900 to-gray-950 text-white flex flex-col justify-center items-center px-4 py-12">
                <div className="w-full max-w-md">
                    {/* Header with Logo */}
                    <div className="text-center mb-8">
                        <img src={logo} alt="R7 Esports" className="h-16 mx-auto mb-3" />
                        <h1 className="text-2xl font-black uppercase tracking-wider text-white flex items-center justify-center gap-2">
                            <Lock size={20} className="text-yellow-500" />
                            <span>R7 Admin Gateway</span>
                        </h1>
                        <p className="text-xs text-gray-400 mt-1">Authorized tournament management access only</p>
                    </div>

                    {/* Dual Auth Container */}
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8">
                        {/* Tab Switcher */}
                        <div className="grid grid-cols-2 gap-2 bg-gray-950/80 p-1.5 rounded-xl border border-gray-800 mb-6">
                            <button
                                type="button"
                                onClick={() => { setAuthMethod('passcode'); setAuthErrorMessage(''); setResetMessage(''); }}
                                className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${
                                    authMethod === 'passcode'
                                        ? 'bg-yellow-500 text-black shadow-md'
                                        : 'text-gray-400 hover:text-white'
                                }`}
                            >
                                <Key size={14} />
                                <span>Passcode Key</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => { setAuthMethod('credentials'); setAuthErrorMessage(''); setResetMessage(''); }}
                                className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${
                                    authMethod === 'credentials'
                                        ? 'bg-yellow-500 text-black shadow-md'
                                        : 'text-gray-400 hover:text-white'
                                }`}
                            >
                                <Mail size={14} />
                                <span>Email & Password</span>
                            </button>
                        </div>

                        {/* Error Alert */}
                        {authErrorMessage && (
                            <div className="mb-5 bg-rose-500/10 border border-rose-500/40 text-rose-300 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5">
                                <AlertCircle size={16} className="shrink-0 text-rose-400" />
                                <span>{authErrorMessage}</span>
                            </div>
                        )}

                        {/* Reset Email Success Alert */}
                        {resetMessage && (
                            <div className="mb-5 bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5">
                                <Check size={16} className="shrink-0 text-emerald-400" />
                                <span>{resetMessage}</span>
                            </div>
                        )}

                        {/* METHOD 1: Server-Verified Passcode Key Form */}
                        {authMethod === 'passcode' && (
                            <form 
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handlePasscodeLogin();
                                }} 
                                className="space-y-4"
                            >
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                                        Admin Passcode Key
                                    </label>
                                    <div className="relative">
                                        <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            value={passcodeKey}
                                            onChange={(e) => setPasscodeKey(e.target.value)}
                                            placeholder="Enter secret admin key"
                                            className="w-full bg-gray-950 border border-gray-700 rounded-xl pl-10 pr-10 py-3 text-sm focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                                        >
                                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-gray-500 mt-1">
                                        Verified securely against server environment credentials.
                                    </p>
                                </div>

                                <button
                                    type="submit"
                                    disabled={authSubmitting}
                                    className="w-full bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-black font-black py-3 px-4 rounded-xl text-sm transition-all shadow-lg shadow-yellow-500/20 flex items-center justify-center gap-2 disabled:opacity-50 mt-4"
                                >
                                    {authSubmitting ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                                    <span>{authSubmitting ? 'Verifying Key...' : 'Unlock Admin Portal'}</span>
                                </button>
                            </form>
                        )}

                        {/* METHOD 2: Firebase Email & Password Form */}
                        {authMethod === 'credentials' && (
                            <form onSubmit={handleCredentialsLogin} className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                                        Admin Email
                                    </label>
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                                        <input
                                            type="email"
                                            value={adminEmail}
                                            onChange={(e) => setAdminEmail(e.target.value)}
                                            placeholder="r7esports@gmail.com"
                                            className="w-full bg-gray-950 border border-gray-700 rounded-xl pl-10 pr-4 py-3 text-sm focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                                        Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            value={adminPassword}
                                            onChange={(e) => setAdminPassword(e.target.value)}
                                            placeholder="••••••••"
                                            className="w-full bg-gray-950 border border-gray-700 rounded-xl pl-10 pr-10 py-3 text-sm focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                                        >
                                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={authSubmitting}
                                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black py-3 px-4 rounded-xl text-sm transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50 mt-4"
                                >
                                    {authSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
                                    <span>{authSubmitting ? 'Authenticating...' : 'Sign In with Firebase'}</span>
                                </button>

                                {/* System in Code: Password Reset Email Trigger */}
                                <div className="pt-2 text-center border-t border-gray-800">
                                    <button
                                        type="button"
                                        onClick={handleSendPasswordReset}
                                        disabled={resetSending}
                                        className="text-xs text-yellow-500 hover:text-yellow-400 font-semibold underline disabled:opacity-50 transition-colors"
                                    >
                                        {resetSending ? 'Sending reset link...' : 'Forgot or want to reset password via email?'}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>

                    <div className="text-center mt-6">
                        <button
                            onClick={() => navigate('/')}
                            className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
                        >
                            ← Return to R7 Esports Home
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const currentFormStatus = getTournamentStatus(startsAt, endsAt);

    // =========================================================================
    // RENDER: Full Authorized Admin Dashboard
    // =========================================================================
    return (
        <div className="min-h-screen bg-gradient-to-b from-gray-950 via-gray-900 to-gray-950 text-white pb-16">
            <div className="max-w-7xl mx-auto px-4 py-6">
                {/* Header with Admin Actions: Change Password & Sign Out */}
                <div className="flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
                    <BackButton path="/" />
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-3 mr-2">
                            <img src={logo} alt="R7 Esports" className="h-12" />
                            <div>
                                <h1 className="text-xl font-black tracking-wider uppercase text-yellow-500">R7 Admin Hub</h1>
                                <p className="text-xs text-gray-400">Tournament Control & Brawl Stars Engine</p>
                            </div>
                        </div>

                        {/* In-Code System: Change Password Button */}
                        <button
                            onClick={() => {
                                setShowPasswordModal(true);
                                setPasswordModalError('');
                                setPasswordModalSuccess('');
                            }}
                            className="flex items-center gap-1.5 px-3 py-2 bg-gray-800 hover:bg-yellow-500/20 text-gray-300 hover:text-yellow-400 rounded-xl text-xs font-bold border border-gray-700 hover:border-yellow-500/40 transition-all shadow-sm"
                            title="Change Admin Password"
                        >
                            <KeyRound size={14} className="text-yellow-500" />
                            <span>Change Password</span>
                        </button>

                        <button
                            onClick={handleSignOut}
                            className="flex items-center gap-1.5 px-3 py-2 bg-gray-800 hover:bg-rose-900/40 text-gray-400 hover:text-rose-300 rounded-xl text-xs font-bold border border-gray-700 hover:border-rose-700/50 transition-all"
                            title="Sign out of admin"
                        >
                            <LogOut size={14} />
                            <span>Sign Out</span>
                        </button>
                    </div>
                </div>

                {/* Top Section Switcher: Tournaments vs News & Articles */}
                <div className="flex items-center gap-3 p-1.5 bg-gray-950/80 rounded-2xl border border-gray-800 mb-8 max-w-md shadow-lg">
                    <button
                        onClick={() => { setActiveAdminTab('tournaments'); }}
                        className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                            activeAdminTab === 'tournaments'
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30'
                                : 'text-gray-400 hover:text-white hover:bg-gray-900'
                        }`}
                    >
                        <Trophy size={18} />
                        <span>Tournaments</span>
                    </button>
                    <button
                        onClick={() => { setActiveAdminTab('articles'); setShowForm(false); setShowTournamentList(false); }}
                        className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                            activeAdminTab === 'articles'
                                ? 'bg-gradient-to-r from-yellow-500 to-amber-500 text-black shadow-lg shadow-yellow-500/30'
                                : 'text-gray-400 hover:text-white hover:bg-gray-900'
                        }`}
                    >
                        <Newspaper size={18} />
                        <span>News & Articles</span>
                    </button>
                </div>

                {activeAdminTab === 'articles' ? (
                    <AdminArticlesSection />
                ) : (
                    <>
                        {/* Primary Action Buttons */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                    <button 
                        onClick={toggleForm}
                        className="flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition-all p-4 rounded-xl text-lg font-bold shadow-lg shadow-blue-500/20"
                    >
                        {showForm ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                        {showForm ? "Close Form" : "Create New Tournament"}
                    </button>
                    <button 
                        onClick={handleManageTournaments}
                        className="flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 transition-all p-4 rounded-xl text-lg font-bold shadow-lg shadow-purple-500/20"
                    >
                        <Users className="h-5 w-5" />
                        {showTournamentList ? "Close Manager" : "Manage Tournaments"}
                    </button>
                </div>

                {/* Status Messages */}
                {successMessage && (
                    <div className="mb-6 bg-emerald-600/90 text-white p-4 rounded-xl flex items-center gap-3 border border-emerald-500 shadow-lg">
                        <Check className="h-6 w-6 shrink-0" />
                        <p className="font-semibold">{successMessage}</p>
                    </div>
                )}

                {/* --- TOURNAMENT CREATION / EDIT FORM --- */}
                {showForm && (
                    <div className="mb-10 bg-gray-900 border border-gray-700/80 rounded-2xl p-6 sm:p-8 shadow-2xl">
                        <div className="flex items-center justify-between border-b border-gray-800 pb-4 mb-6">
                            <div>
                                <h2 className="text-2xl font-black tracking-wide text-white flex items-center gap-2">
                                    {isEditing ? <Edit className="h-6 w-6 text-yellow-500" /> : <Plus className="h-6 w-6 text-blue-500" />}
                                    {isEditing ? 'Edit Tournament' : 'Create New Tournament'}
                                </h2>
                                <p className="text-sm text-gray-400 mt-1">Configure modes, scheduling, cumulative scoring window, and prize pools.</p>
                            </div>
                            <button onClick={toggleForm} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white">
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Tournament Name */}
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-gray-300">Tournament Name</label>
                                    <div className="relative">
                                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                        <input
                                            type="text"
                                            value={tournamentName}
                                            onChange={(e) => {
                                                const nextName = e.target.value;
                                                setTournamentName(nextName);
                                                if (!isEditing && !categoryManuallySelected && /\branked\b/i.test(nextName)) {
                                                    setCategory('ranked');
                                                }
                                            }}
                                            className="w-full bg-gray-800/90 border border-gray-700 rounded-xl pl-10 pr-4 py-3 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                            placeholder="e.g. Brawl Masters Weekly Cup"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Tournament Type (Team Size) */}
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-gray-300">Format / Team Size</label>
                                    <div className="relative">
                                        <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                        <select
                                            value={type}
                                            onChange={(e) => setType(e.target.value)}
                                            className="w-full bg-gray-800/90 border border-gray-700 rounded-xl pl-10 pr-4 py-3 appearance-none focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium"
                                            required
                                        >
                                            <option value="1v1">Solo (1v1) - Solo Showdown & Ranked</option>
                                            <option value="2v2">Duo (2v2) - Duo Showdown</option>
                                            <option value="3v3">Squad (3v3) - Gem Grab, Brawl Ball, Bounty</option>
                                        </select>
                                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
                                    </div>
                                </div>

                                {/* Tournament Category: Trophy vs Ranked */}
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-gray-300 flex items-center justify-between">
                                        <span>Brawl Stars Mode Category</span>
                                        <span className="text-xs text-yellow-500 font-bold uppercase tracking-wider">Scoring Filter</span>
                                    </label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => { setCategory('trophy'); setCategoryManuallySelected(true); }}
                                            className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-bold text-sm transition-all ${
                                                category === 'trophy' 
                                                    ? 'bg-amber-500/20 border-amber-500 text-amber-300 ring-2 ring-amber-500/50 shadow-lg shadow-amber-500/10' 
                                                    : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                                            }`}
                                        >
                                            <Trophy size={18} className={category === 'trophy' ? 'text-amber-400' : ''} />
                                            <span>Trophy Ladder</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => { setCategory('ranked'); setCategoryManuallySelected(true); }}
                                            className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-bold text-sm transition-all ${
                                                category === 'ranked' 
                                                    ? 'bg-purple-500/20 border-purple-500 text-purple-300 ring-2 ring-purple-500/50 shadow-lg shadow-purple-500/10' 
                                                    : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                                            }`}
                                        >
                                            <Swords size={18} className={category === 'ranked' ? 'text-purple-400' : ''} />
                                            <span>Ranked Mode</span>
                                        </button>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1">
                                        {category === 'trophy' 
                                            ? '🏆 Filters & tracks standard trophy ladder matches only (Ranked battles excluded).' 
                                            : '⚔️ Filters & tracks soloRanked / teamRanked competitive battles only.'}
                                    </p>
                                    {/\branked\b/i.test(tournamentName) && category === 'trophy' && (
                                        <div className="mt-2 p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <span className="text-amber-200 font-medium">
                                                ⚠️ Tournament name includes &quot;Ranked&quot;, but scoring is set to <strong>Trophy Ladder</strong>.
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => { setCategory('ranked'); setCategoryManuallySelected(true); }}
                                                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold transition-colors"
                                            >
                                                Switch to Ranked Mode
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* Prize Pool (R7 Tokens) */}
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-gray-300">Prize Pool (R7 Tokens)</label>
                                    <div className="relative">
                                        <Coins className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-emerald-400" />
                                        <input
                                            type="number"
                                            value={prizePool}
                                            onChange={(e) => setPrizePool(e.target.value)}
                                            className="w-full bg-gray-800/90 border border-gray-700 rounded-xl pl-10 pr-4 py-3 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                            placeholder="5000"
                                            min="0"
                                        />
                                    </div>
                                    <div className="flex flex-wrap gap-2 pt-1">
                                        {[1000, 2500, 5000, 10000].map(amt => (
                                            <button
                                                key={amt}
                                                type="button"
                                                onClick={() => setPrizePool(amt)}
                                                className="text-xs bg-gray-800 hover:bg-gray-700 border border-gray-700 px-2.5 py-1 rounded-lg text-emerald-400 font-bold transition-all"
                                            >
                                                {amt.toLocaleString()} R7 Tokens
                                            </button>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={() => setPrizePool(0)}
                                            className="text-xs bg-gray-800 hover:bg-gray-700 border border-gray-700 px-2.5 py-1 rounded-lg text-gray-400 font-medium"
                                        >
                                            Free
                                        </button>
                                    </div>
                                </div>

                                {/* DEDICATED TIME SECTION */}
                                <div className="md:col-span-2 bg-gray-800/60 border border-indigo-500/30 rounded-2xl p-5 space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-700/60 pb-3">
                                        <div className="flex items-center gap-2">
                                            <Clock className="h-5 w-5 text-indigo-400" />
                                            <h3 className="font-bold text-base text-white">Tournament Time & Scheduling</h3>
                                            <span className="text-xs text-gray-400">(Cumulative matches outside this window are ignored)</span>
                                        </div>
                                        <div className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-2 ${currentFormStatus.color}`}>
                                            <span className={`w-2 h-2 rounded-full ${currentFormStatus.dot}`} />
                                            <span>{currentFormStatus.label}</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <label className="text-xs font-bold uppercase tracking-wider text-gray-300">Start Time</label>
                                                <button
                                                    type="button"
                                                    onClick={setStartToNow}
                                                    className="text-xs text-indigo-400 hover:text-indigo-300 underline font-medium"
                                                >
                                                    Set to Now
                                                </button>
                                            </div>
                                            <div className="relative">
                                                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
                                                <input
                                                    type="datetime-local"
                                                    value={startsAt}
                                                    onChange={(e) => setStartsAt(e.target.value)}
                                                    className="w-full bg-gray-900 border border-gray-700 rounded-xl pl-10 pr-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold uppercase tracking-wider text-gray-300">End Time</label>
                                            <div className="relative">
                                                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
                                                <input
                                                    type="datetime-local"
                                                    value={endsAt}
                                                    onChange={(e) => setEndsAt(e.target.value)}
                                                    className="w-full bg-gray-900 border border-gray-700 rounded-xl pl-10 pr-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-2 border-t border-gray-700/50">
                                        <p className="text-xs text-gray-400 font-semibold mb-2 flex items-center gap-1.5">
                                            <Sparkles size={14} className="text-indigo-400" />
                                            <span>Quick Duration Presets (Auto-calculates End Time from Start):</span>
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={() => applyDurationPreset(1)}
                                                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded-lg text-xs font-bold text-gray-200 transition-all hover:scale-105"
                                            >
                                                ⚡ 1 Hour Blitz
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => applyDurationPreset(12)}
                                                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded-lg text-xs font-bold text-gray-200 transition-all hover:scale-105"
                                            >
                                                ⏱️ 12 Hours Mini
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => applyDurationPreset(24)}
                                                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded-lg text-xs font-bold text-gray-200 transition-all hover:scale-105"
                                            >
                                                📅 24 Hours (1 Day)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => applyDurationPreset(48)}
                                                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded-lg text-xs font-bold text-gray-200 transition-all hover:scale-105"
                                            >
                                                🏆 Weekend 48h
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => applyDurationPreset(168)}
                                                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 border border-gray-600 rounded-lg text-xs font-bold text-gray-200 transition-all hover:scale-105"
                                            >
                                                🌟 7 Days Week
                                            </button>
                                            {(startsAt || endsAt) && (
                                                <button
                                                    type="button"
                                                    onClick={() => { setStartsAt(''); setEndsAt(''); }}
                                                    className="px-3 py-1.5 bg-red-900/30 hover:bg-red-900/50 border border-red-700/60 rounded-lg text-xs font-bold text-red-300 transition-all"
                                                >
                                                    Clear Time
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Thumbnail Upload */}
                                <div className="space-y-2 md:col-span-2">
                                    <label className="text-sm font-semibold text-gray-300">Tournament Thumbnail Banner</label>
                                    <div className="relative border-2 border-dashed border-gray-700 rounded-2xl p-4 bg-gray-800/40 hover:bg-gray-800/70 transition-all text-center">
                                        {isUploading ? (
                                            <div className="flex flex-col items-center gap-2 py-6">
                                                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                                                <p className="text-sm text-gray-400">Uploading to Cloudinary CDN...</p>
                                            </div>
                                        ) : thumbnailURL ? (
                                            <div className="relative inline-block">
                                                <img src={thumbnailURL} alt="Preview" className="h-40 rounded-xl object-cover mx-auto shadow-2xl border border-gray-700" />
                                                <button 
                                                    type="button"
                                                    onClick={() => setThumbnailURL('')}
                                                    className="absolute -top-2 -right-2 bg-red-600 rounded-full p-1.5 hover:bg-red-500 shadow-lg"
                                                >
                                                    <X className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ) : (
                                            <label className="cursor-pointer flex flex-col items-center gap-2 py-6">
                                                <Upload className="h-9 w-9 text-gray-400" />
                                                <span className="text-sm font-medium text-gray-300">Click to upload tournament cover image</span>
                                                <span className="text-xs text-gray-500">PNG, JPG, or WEBP (16:9 recommended)</span>
                                                <input 
                                                    type="file" 
                                                    className="hidden" 
                                                    accept="image/*" 
                                                    onChange={handleImageUpload} 
                                                />
                                            </label>
                                        )}
                                    </div>
                                </div>

                                {/* Description */}
                                <div className="space-y-2 md:col-span-2">
                                    <label className="text-sm font-semibold text-gray-300">Description / Rules</label>
                                    <div className="relative">
                                        <AlertCircle className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                                        <textarea
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                            rows={3}
                                            className="w-full bg-gray-800/90 border border-gray-700 rounded-xl pl-10 pr-4 py-3 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                            placeholder="Cumulative points tournament rules, guidelines, eligibility..."
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Slots */}
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-gray-300">Available Slots</label>
                                    <div className="relative">
                                        <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                        <input
                                            type="number"
                                            value={slots}
                                            onChange={(e) => setSlots(e.target.value)}
                                            className="w-full bg-gray-800/90 border border-gray-700 rounded-xl pl-10 pr-4 py-3 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                            placeholder="e.g. 50 or 100"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Discord Link */}
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-gray-300">Discord Server Link</label>
                                    <div className="relative">
                                        <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                        <input
                                            type="text"
                                            value={discordlink}
                                            onChange={(e) => setDiscordLink(e.target.value)}
                                            className="w-full bg-gray-800/90 border border-gray-700 rounded-xl pl-10 pr-4 py-3 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                            placeholder="https://discord.gg/..."
                                            required
                                        />
                                    </div>
                                </div>
                            </div>

                            {tournamentError && (
                                <div className="bg-red-500/10 border border-red-500/30 text-red-300 px-4 py-3 rounded-xl text-sm flex items-center gap-2">
                                    <AlertCircle className="h-4 w-4 shrink-0" />
                                    <span>{tournamentError}</span>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isSavingTournament || isUploading}
                                className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 disabled:opacity-60 disabled:cursor-not-allowed text-white px-6 py-4 rounded-xl font-black text-lg transition-all shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-2"
                            >
                                {isSavingTournament ? (
                                    <Loader2 className="h-5 w-5 animate-spin" />
                                ) : isEditing ? (
                                    <Edit className="h-5 w-5" />
                                ) : (
                                    <Plus className="h-5 w-5" />
                                )}
                                {isSavingTournament
                                    ? (isEditing ? 'Saving Changes...' : 'Publishing Tournament...')
                                    : (isEditing ? 'Save Tournament Changes' : 'Publish Tournament')}
                            </button>
                        </form>
                    </div>
                )}

                {/* --- TOURNAMENT CARDS LIST VIEW --- */}
                {showTournamentList && !selectedTournament && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-2xl font-black tracking-wide">All Tournaments ({tournaments.length})</h2>
                            <p className="text-sm text-gray-400">Click any tournament to view registered players & trigger score sync</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {tournaments.map(tournament => {
                                const status = getTournamentStatus(tournament.startsAt, tournament.endsAt);
                                return (
                                    <div 
                                        key={tournament.id} 
                                        className="bg-gray-900 border border-gray-800 hover:border-indigo-500/80 rounded-2xl overflow-hidden transition-all duration-300 shadow-xl flex flex-col group"
                                    >
                                        <div className="relative h-48 overflow-hidden bg-gray-800">
                                            <img 
                                                src={tournament.thumbnail} 
                                                alt={tournament.name} 
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/40 to-transparent" />
                                            
                                            <div className={`absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1.5 backdrop-blur-md ${status.color}`}>
                                                <span className={`w-2 h-2 rounded-full ${status.dot}`} />
                                                <span>{status.label}</span>
                                            </div>

                                            <div className="absolute top-3 right-3 flex items-center gap-1">
                                                {tournament.category === 'ranked' ? (
                                                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-900/80 text-purple-200 border border-purple-500/40 backdrop-blur-md flex items-center gap-1">
                                                        <Swords size={12} /> Ranked
                                                    </span>
                                                ) : (
                                                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-900/80 text-amber-200 border border-amber-500/40 backdrop-blur-md flex items-center gap-1">
                                                        <Trophy size={12} /> Trophy
                                                    </span>
                                                )}
                                            </div>

                                            {tournament.prizePool > 0 && (
                                                <div className="absolute bottom-3 left-3 px-3 py-1 rounded-lg text-xs font-black bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 backdrop-blur-md flex items-center gap-1">
                                                    <Coins size={12} />
                                                    <span>{Number(tournament.prizePool).toLocaleString()} R7 Tokens</span>
                                                </div>
                                            )}

                                            <div className="absolute bottom-3 right-3 flex items-center gap-2">
                                                <button 
                                                    onClick={() => handleEditTournament(tournament)} 
                                                    className="p-2 bg-blue-600/90 hover:bg-blue-500 text-white rounded-lg transition-colors backdrop-blur-md"
                                                    title="Edit Tournament"
                                                >
                                                    <Edit size={14} />
                                                </button>
                                                <button 
                                                    onClick={() => handleDeleteTournament(tournament.id)} 
                                                    className="p-2 bg-red-600/90 hover:bg-red-500 text-white rounded-lg transition-colors backdrop-blur-md"
                                                    title="Delete Tournament"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>

                                        <div 
                                            className="p-5 flex-1 flex flex-col justify-between cursor-pointer"
                                            onClick={() => handleTournamentClick(tournament)}
                                        >
                                            <div>
                                                <h3 className="text-lg font-black text-white group-hover:text-indigo-400 transition-colors line-clamp-1 mb-1.5">
                                                    {tournament.name}
                                                </h3>
                                                <p className="text-gray-400 text-xs line-clamp-2 mb-4">
                                                    {tournament.description}
                                                </p>
                                            </div>

                                            <div className="border-t border-gray-800/80 pt-3 space-y-2 text-xs text-gray-400">
                                                <div className="flex items-center justify-between">
                                                    <span className="flex items-center gap-1.5"><Users size={14} className="text-blue-400" /> Slots: {tournament.slots}</span>
                                                    <span className="font-semibold text-gray-300 uppercase">{tournament.type}</span>
                                                </div>
                                                <div className="flex items-center justify-between">
                                                    <span className="flex items-center gap-1.5"><Clock size={14} className="text-indigo-400" /> Window:</span>
                                                    <span className="text-gray-300 font-medium">
                                                        {tournament.startsAt ? formatDisplayDate(tournament.startsAt) : 'Anytime'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* --- SELECTED TOURNAMENT PARTICIPANTS & SYNC MANAGER --- */}
                {selectedTournament && (
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl animate-in fade-in duration-300">
                        <div className="p-6 border-b border-gray-800 bg-gray-900/80 flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Tournament Details & Management</span>
                                    {selectedTournament.category === 'ranked' ? (
                                        <span className="px-2 py-0.5 rounded text-[11px] font-black bg-purple-900/60 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                                            <Swords size={10} /> Ranked Mode
                                        </span>
                                    ) : (
                                        <span className="px-2 py-0.5 rounded text-[11px] font-black bg-amber-900/60 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                                            <Trophy size={10} /> Trophy Ladder
                                        </span>
                                    )}
                                </div>
                                <h2 className="text-3xl font-black text-white">{selectedTournament.name}</h2>
                                <p className="text-sm text-gray-400 mt-1 flex items-center gap-3">
                                    <span>Time: {formatDisplayDate(selectedTournament.startsAt)} - {formatDisplayDate(selectedTournament.endsAt)}</span>
                                    {selectedTournament.prizePool > 0 && (
                                        <span className="text-emerald-400 font-bold">Prize Pool: {Number(selectedTournament.prizePool).toLocaleString()} R7 Tokens</span>
                                    )}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                {selectedTournament.category !== 'ranked' ? (
                                    <button
                                        onClick={() => handleQuickSwitchCategory(selectedTournament, 'ranked')}
                                        disabled={switchingCategory}
                                        className={`flex items-center gap-2 px-4 py-2.5 text-sm font-black rounded-xl border transition-all disabled:opacity-50 ${
                                            /\branked\b/i.test(selectedTournament.name || '')
                                                ? 'bg-purple-600 hover:bg-purple-500 text-white border-purple-400 shadow-lg shadow-purple-500/20'
                                                : 'bg-purple-950/60 hover:bg-purple-900/70 text-purple-200 border-purple-500/40'
                                        }`}
                                        title="Switch this tournament to Ranked scoring"
                                    >
                                        {switchingCategory ? <RefreshCw size={15} className="animate-spin" /> : <Swords size={15} />}
                                        <span>{switchingCategory ? 'Switching...' : 'Switch to Ranked Mode'}</span>
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => handleQuickSwitchCategory(selectedTournament, 'trophy')}
                                        disabled={switchingCategory}
                                        className="flex items-center gap-2 px-3.5 py-2 bg-gray-800 hover:bg-gray-700 text-amber-300 border border-amber-500/30 font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                                        title="Switch this tournament to Trophy Ladder scoring"
                                    >
                                        {switchingCategory ? <RefreshCw size={14} className="animate-spin" /> : <Trophy size={14} />}
                                        <span>{switchingCategory ? 'Switching...' : 'Switch to Trophy'}</span>
                                    </button>
                                )}
                                <button
                                    onClick={() => handleForceSyncAll(selectedTournament.id)}
                                    disabled={syncingPlayer !== null}
                                    className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-sm rounded-xl shadow-lg transition-all disabled:opacity-50"
                                >
                                    {syncingPlayer === 'ALL' ? (
                                        <RefreshCw size={16} className="animate-spin" />
                                    ) : (
                                        <Zap size={16} />
                                    )}
                                    <span>{syncingPlayer === 'ALL' ? 'Syncing All...' : 'Force Sync All Players'}</span>
                                </button>
                                <button 
                                    onClick={() => handleEditTournament(selectedTournament)} 
                                    className="p-2.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-xl transition-colors"
                                    title="Edit Tournament Settings"
                                >
                                    <Edit size={18} />
                                </button>
                                <button 
                                    onClick={() => setSelectedTournament(null)} 
                                    className="p-2.5 hover:bg-gray-800 rounded-xl text-gray-400 hover:text-white transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {syncStatusMsg && (
                            <div className="bg-indigo-900/70 border-y border-indigo-700/60 px-6 py-3 flex items-center gap-3 text-indigo-200 text-sm">
                                <RefreshCw size={16} className="animate-spin text-indigo-400 shrink-0" />
                                <span>{syncStatusMsg}</span>
                            </div>
                        )}

                        <div className="p-6 space-y-8">
                            <div>
                                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                                    <div className="flex items-center gap-2">
                                        <Trophy className="h-5 w-5 text-yellow-500" />
                                        <h3 className="text-xl font-bold text-white">Live Leaderboard & Scored Players</h3>
                                        <span className="text-xs bg-gray-800 px-2.5 py-1 rounded-full text-gray-400 font-bold">
                                            {leaderboards[selectedTournament.id]?.length || 0} Registered
                                        </span>
                                        <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                                            selectedTournament.category === 'ranked'
                                                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                        }`}>
                                            {selectedTournament.category === 'ranked' ? 'Ranked Scoring' : 'Trophy Scoring'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <p className="text-xs text-gray-400 hidden sm:block">Cumulative points from start till end</p>
                                        {selectedTournament.category === 'ranked' && (
                                            <button
                                                type="button"
                                                onClick={() => openAddRankedMatchModal()}
                                                className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-lg shadow-purple-600/20 transition"
                                            >
                                                <Plus size={14} /> Record Match Result
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <details className="mb-4 bg-gray-950/70 border border-gray-800 rounded-xl overflow-hidden group">
                                        <summary className="p-3.5 cursor-pointer font-bold text-sm text-yellow-400 hover:bg-gray-800/50 flex items-center justify-between transition-colors">
                                            <span className="flex items-center gap-2">
                                                <Zap size={16} className="text-yellow-400" />
                                                <span>
                                                    {selectedTournament.category === 'ranked'
                                                        ? 'Ranked Tournament Scoring Rules & Verification Reference'
                                                        : 'Tournament Scoring Rules & Calculation Verification Reference'}
                                                </span>
                                            </span>
                                            <ChevronDown size={16} className="text-gray-400 group-open:rotate-180 transition-transform" />
                                        </summary>
                                        {selectedTournament.category === 'ranked' ? (
                                            <div className="p-4 border-t border-gray-800 space-y-3 text-xs">
                                                <p className="text-gray-300">
                                                    Points are awarded for every eligible Ranked match won based on the player&apos;s Ranked tier before the match starts. Losses and Bronze wins always award 0 pts.
                                                </p>
                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                                                    {RANKED_TIERS.map((t) => (
                                                        <div key={t.tier} className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between">
                                                            <span>{t.tier}</span>
                                                            <strong className={t.pointsPerWin === 0 ? 'text-gray-500' : 'text-yellow-400'}>{t.pointsPerWin} pts</strong>
                                                        </div>
                                                    ))}
                                                </div>
                                                <div className="bg-gray-900/60 p-2.5 rounded border border-gray-800 space-y-1 text-[11px] text-gray-400">
                                                    <div><strong className="text-emerald-400">Total Score:</strong> Sum of points earned from all wins.</div>
                                                    <div><strong className="text-rose-400">Loss Penalty:</strong> 0 pts deducted on loss (never negative).</div>
                                                    <div><strong className="text-purple-300">Tiebreaker:</strong> Sorted by Total Score descending, then Total Ranked Wins descending.</div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="p-4 border-t border-gray-800 space-y-3 text-xs">
                                                <p className="text-gray-300">
                                                    Tournament scoring is calculated per-brawler based on battle log trophy gains/losses during active tournament play (on or after player registration).
                                                </p>
                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-400 flex justify-between"><span>&lt; 800</span><strong className="text-gray-500">0 pts</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>800–999</span><strong className="text-yellow-400">1x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>1000–1199</span><strong className="text-yellow-400">1.5x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>1200–1399</span><strong className="text-yellow-400">2x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>1400–1599</span><strong className="text-yellow-400">3.5x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>1600–1799</span><strong className="text-yellow-400">5x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>1800–1999</span><strong className="text-yellow-400">8x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>2000–2199</span><strong className="text-yellow-400">14x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>2200–2399</span><strong className="text-yellow-400">20x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>2400–2599</span><strong className="text-yellow-400">28x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-gray-300 flex justify-between"><span>2600–2799</span><strong className="text-yellow-400">36x</strong></div>
                                                    <div className="bg-gray-900 p-2 rounded border border-gray-800 text-amber-400 flex justify-between"><span>2800+</span><strong className="text-amber-400">48x</strong></div>
                                                </div>
                                                <div className="bg-gray-900/60 p-2.5 rounded border border-gray-800 space-y-1 text-[11px] text-gray-400">
                                                    <div><strong className="text-rose-400">🔻 Trophy Loss:</strong> Fixed penalty of -1 point per trophy lost regardless of bracket.</div>
                                                    <div><strong className="text-blue-400">⚖️ Split Ranges:</strong> Battles crossing brackets calculate each bracket independently (e.g. 990 to 1010 = 10×1 + 10×1.5 = 25 pts).</div>
                                                    <div><strong className="text-red-400">🚫 Duels Excluded:</strong> Duels matches are strictly excluded (0 pts awarded). Excluded matches appear in player history with reason.</div>
                                                </div>
                                            </div>
                                        )}
                                    </details>

                                {leaderboards[selectedTournament.id]?.length > 0 ? (
                                    

                                    <div className="border border-gray-800 rounded-xl overflow-x-auto bg-gray-950/60">
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-gray-800/80 text-gray-400 text-xs uppercase tracking-wider border-b border-gray-800">
                                                <tr>
                                                    <th className="py-3 px-4">Rank</th>
                                                    <th className="py-3 px-4">Player / Tag</th>
                                                    {selectedTournament.category === 'ranked' ? (
                                                        <>
                                                            <th className="py-3 px-4 text-center text-purple-300">Current Tier</th>
                                                            <th className="py-3 px-4 text-center">Wins / Losses</th>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <th className="py-3 px-4 text-center text-emerald-400">Trophies (+ / -)</th>
                                                            <th className="py-3 px-4 text-center">Eligible Battles</th>
                                                        </>
                                                    )}
                                                    <th className="py-3 px-4 text-right">Total Points</th>
                                                    <th className="py-3 px-4 text-center">Admin Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-800/60">
                                                {leaderboards[selectedTournament.id].map((player, idx) => {
                                                    const tag = player.playerTag || player.id;
                                                    const isPlayerSyncing = syncingPlayer === tag;
                                                    const isVerifying = verifyingTag === tag;
                                                    const isRankedRow = selectedTournament.category === 'ranked';
                                                    const rankDisplay = player.currentRankedLabel || player.currentRankedTier;
                                                    return (
                                                        <tr key={player.id || tag} className="hover:bg-gray-850/50 transition-colors">
                                                            <td className="py-3 px-4 font-black text-gray-300">
                                                                #{idx + 1}
                                                            </td>
                                                            <td className="py-3 px-4">
                                                                <div className="font-bold text-white">{getAdminPlayerDisplayName(player)}</div>
                                                                <div className="text-xs font-mono text-slate-400">{tag}</div>
                                                            </td>
                                                            {isRankedRow ? (
                                                                <>
                                                                    <td className="py-3 px-4 text-center">
                                                                        <div className="inline-flex flex-col items-center gap-1">
                                                                            <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border ${getRankedTierBadgeClass(rankDisplay)}`}>
                                                                                {rankDisplay || 'Unverified'}
                                                                                {player.rankVerified && <Check size={11} className="text-emerald-400" />}
                                                                            </span>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleVerifyPlayerRank(player, 'api')}
                                                                                disabled={isVerifying}
                                                                                className="text-[10px] text-purple-300 hover:text-purple-200 underline disabled:opacity-50"
                                                                            >
                                                                                {isVerifying ? 'Verifying...' : 'Verify via API'}
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-3 px-4 text-center">
                                                                        <button
                                                                            onClick={() => fetchPlayerMatchHistory(selectedTournament.id, player)}
                                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-800/80 hover:bg-indigo-600/20 text-gray-300 hover:text-indigo-300 rounded-lg text-xs font-mono font-bold border border-gray-700/60 hover:border-indigo-500/40 transition-all cursor-pointer"
                                                                            title="Click to view match history"
                                                                        >
                                                                            <span className="text-emerald-400">{player.rankedWins || 0}W</span>
                                                                            <span className="text-gray-500">/</span>
                                                                            <span className="text-rose-400">{player.rankedLosses || 0}L</span>
                                                                        </button>
                                                                    </td>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <td className="py-3 px-4 text-center font-mono">
                                                                        <span className="text-emerald-400 font-bold">+{player.totalTrophiesGained || 0}</span>
                                                                        <span className="text-gray-500 mx-1">/</span>
                                                                        <span className="text-rose-400 font-bold">-{player.totalTrophiesLost || 0}</span>
                                                                    </td>
                                                                    <td className="py-3 px-4 text-center">
                                                                        <button
                                                                            onClick={() => fetchPlayerMatchHistory(selectedTournament.id, player)}
                                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-800/80 hover:bg-indigo-600/20 text-gray-300 hover:text-indigo-300 rounded-lg text-xs font-mono font-bold border border-gray-700/60 hover:border-indigo-500/40 transition-all cursor-pointer"
                                                                            title="Click to view match history"
                                                                        >
                                                                            <Eye size={12} className="text-indigo-400" />
                                                                            <span>{player.eligibleBattlesCount || player.matchesPlayed || 0}</span>
                                                                        </button>
                                                                    </td>
                                                                </>
                                                            )}
                                                            <td className="py-3 px-4 text-right">
                                                                <span className="text-base font-black font-mono text-yellow-400">
                                                                    {(player.totalScore || 0).toLocaleString()}
                                                                </span>
                                                                <span className="text-xs text-gray-500 ml-1">pts</span>
                                                            </td>
                                                            <td className="py-3 px-4 text-center">
                                                                <div className="flex items-center justify-center gap-2">
                                                                    {isRankedRow && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => openAddRankedMatchModal(player)}
                                                                            className="px-2.5 py-1.5 bg-purple-600/20 hover:bg-purple-600/35 text-xs font-bold text-purple-300 rounded-lg border border-purple-500/30 transition-all flex items-center gap-1"
                                                                            title="Add Ranked Match Result"
                                                                        >
                                                                            <Plus size={12} />
                                                                            <span>Match</span>
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        onClick={() => fetchPlayerMatchHistory(selectedTournament.id, player)}
                                                                        className="px-2.5 py-1.5 bg-indigo-600/15 hover:bg-indigo-600/25 text-xs font-bold text-indigo-300 rounded-lg border border-indigo-500/30 hover:border-indigo-500/50 transition-all flex items-center justify-center gap-1.5"
                                                                        title="View player match history"
                                                                    >
                                                                        <Eye size={12} />
                                                                        <span>History</span>
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleForceSyncPlayer(selectedTournament.id, tag)}
                                                                        disabled={syncingPlayer !== null}
                                                                        className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-xs font-bold text-gray-300 hover:text-white rounded-lg border border-gray-700 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                                                                        title="Sync latest matches from Supercell API"
                                                                    >
                                                                        <RefreshCw size={12} className={isPlayerSyncing ? 'animate-spin' : ''} />
                                                                        <span>{isPlayerSyncing ? 'Syncing...' : 'Sync'}</span>
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="text-center py-10 bg-gray-950/40 border border-dashed border-gray-800 rounded-xl text-gray-400">
                                        <Trophy className="h-10 w-10 mx-auto mb-2 opacity-30 text-yellow-500" />
                                        <p className="font-medium">No Brawl Stars players on this leaderboard yet.</p>
                                        <p className="text-xs text-gray-500 mt-1">Players will appear here once they register or sync on the tournament page.</p>
                                    </div>
                                )}
                            </div>

                            {teams[selectedTournament.id]?.length > 0 && (
                                <div className="border-t border-gray-800 pt-6">
                                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                                        <Users className="h-5 w-5 text-blue-400" />
                                        <span>Registered Teams & Rosters ({teams[selectedTournament.id].length})</span>
                                    </h3>
                                    <div className="space-y-3">
                                        {teams[selectedTournament.id].map(team => (
                                            <details key={team.id} className="bg-gray-800/40 rounded-xl border border-gray-800 group transition-all">
                                                <summary className="p-4 cursor-pointer font-bold hover:bg-gray-800/80 rounded-xl transition-colors flex items-center justify-between">
                                                    <span className="flex items-center gap-2 text-white">
                                                        <Users size={16} className="text-indigo-400" />
                                                        {team.teamName || team.discordUsername || 'Team Entry'}
                                                    </span>
                                                    <ChevronDown className="h-5 w-5 text-gray-400 transform group-open:rotate-180 transition-transform" />
                                                </summary>
                                                <div className="p-4 border-t border-gray-800 bg-gray-900/60 space-y-3 text-sm">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                                        <div className="p-3 bg-gray-950/60 rounded-lg border border-gray-800 flex items-center justify-between">
                                                            <div>
                                                                <p className="text-xs text-indigo-400 font-bold uppercase tracking-wider mb-1">Player 1</p>
                                                                <p className="font-semibold text-white">{team.player1InGameName || team.brawlStarsName || team.discordUsername || 'Player'}</p>
                                                                <p className="text-xs font-mono text-gray-400">{team.player1Id || team.playerTag || 'N/A'}</p>
                                                            </div>
                                                            {(team.playerTag || team.player1Id) && (
                                                                <button
                                                                    onClick={() => fetchPlayerMatchHistory(selectedTournament.id, {
                                                                        playerTag: team.playerTag || team.player1Id,
                                                                        discordUsername: team.discordUsername,
                                                                        playerName: team.brawlStarsName || team.discordUsername
                                                                    })}
                                                                    className="px-2 py-1 bg-gray-800 hover:bg-indigo-600/20 text-gray-400 hover:text-indigo-300 rounded-lg border border-gray-700 transition-all flex items-center gap-1 text-xs font-bold"
                                                                    title="View Match History"
                                                                >
                                                                    <Eye size={12} />
                                                                    <span>Matches</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                        {team.player2Id && (
                                                            <div className="p-3 bg-gray-950/60 rounded-lg border border-gray-800 flex items-center justify-between">
                                                                <div>
                                                                    <p className="text-xs text-indigo-400 font-bold uppercase tracking-wider mb-1">Player 2</p>
                                                                    <p className="font-semibold text-white">{team.player2InGameName}</p>
                                                                    <p className="text-xs font-mono text-gray-400">{team.player2Id}</p>
                                                                </div>
                                                                <button
                                                                    onClick={() => fetchPlayerMatchHistory(selectedTournament.id, {
                                                                        playerTag: team.player2Id,
                                                                        playerName: team.player2InGameName
                                                                    })}
                                                                    className="px-2 py-1 bg-gray-800 hover:bg-indigo-600/20 text-gray-400 hover:text-indigo-300 rounded-lg border border-gray-700 transition-all flex items-center gap-1 text-xs font-bold"
                                                                    title="View Match History"
                                                                >
                                                                    <Eye size={12} />
                                                                    <span>Matches</span>
                                                                </button>
                                                            </div>
                                                        )}
                                                        {team.player3Id && (
                                                            <div className="p-3 bg-gray-950/60 rounded-lg border border-gray-800 flex items-center justify-between">
                                                                <div>
                                                                    <p className="text-xs text-indigo-400 font-bold uppercase tracking-wider mb-1">Player 3</p>
                                                                    <p className="font-semibold text-white">{team.player3InGameName}</p>
                                                                    <p className="text-xs font-mono text-gray-400">{team.player3Id}</p>
                                                                </div>
                                                                <button
                                                                    onClick={() => fetchPlayerMatchHistory(selectedTournament.id, {
                                                                        playerTag: team.player3Id,
                                                                        playerName: team.player3InGameName
                                                                    })}
                                                                    className="px-2 py-1 bg-gray-800 hover:bg-indigo-600/20 text-gray-400 hover:text-indigo-300 rounded-lg border border-gray-700 transition-all flex items-center gap-1 text-xs font-bold"
                                                                    title="View Match History"
                                                                >
                                                                    <Eye size={12} />
                                                                    <span>Matches</span>
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </details>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
                    </>
                )}
            </div>

            {/* ========================================================================= */}
            {/* PLAYER MATCH HISTORY & SCORING MODAL */}
            {/* ========================================================================= */}
            {historyPlayer && (() => {
                const isRankedHistory = selectedTournament?.category === 'ranked';
                const totalScore = playerMatches.reduce((acc, m) => acc + (m.isExcluded ? 0 : (m.pointsAwarded !== undefined ? m.pointsAwarded : (m.score || 0))), 0);
                const eligibleMatches = playerMatches.filter(m => !m.isExcluded && !((m.gameMode || m.mode || '').toLowerCase().includes('duel'))).length;
                const rankedWinsCount = playerMatches.filter(m => {
                    if (m.isExcluded) return false;
                    const r = String(m.matchResult || m.result || '').toLowerCase();
                    return r === 'win' || r === 'victory';
                }).length;
                const rankedLossesCount = playerMatches.filter(m => {
                    if (m.isExcluded) return false;
                    const r = String(m.matchResult || m.result || '').toLowerCase();
                    return r === 'loss' || r === 'defeat';
                }).length;
                const trophiesGained = playerMatches.reduce((acc, m) => acc + ((m.trophyChange > 0 && !m.isExcluded) ? m.trophyChange : 0), 0);
                const trophiesLost = playerMatches.reduce((acc, m) => acc + ((m.trophyChange < 0 && !m.isExcluded) ? Math.abs(m.trophyChange) : 0), 0);
                const excludedDuelsCount = playerMatches.filter(m => m.isExcluded || ((m.gameMode || m.mode || '').toLowerCase().includes('duel'))).length;
                const currentRankedDisplay = historyPlayer.currentRankedLabel || historyPlayer.currentRankedTier || 'Unverified';

                // Aggregate Brawlers Used
                const brawlersSummary = {};
                playerMatches.forEach(m => {
                    const bName = m.brawlerName || 'Unknown';
                    if (!brawlersSummary[bName]) {
                        brawlersSummary[bName] = { name: bName, matches: 0, points: 0, trophies: 0 };
                    }
                    brawlersSummary[bName].matches++;
                    brawlersSummary[bName].points += (m.isExcluded ? 0 : (m.pointsAwarded !== undefined ? m.pointsAwarded : (m.score || 0)));
                    brawlersSummary[bName].trophies += (m.trophyChange || 0);
                });
                const brawlersList = Object.values(brawlersSummary);

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
                        <div className="bg-gray-900 border border-gray-800 rounded-2xl max-w-3xl w-full p-6 shadow-2xl relative max-h-[88vh] flex flex-col">
                            {/* Modal Header */}
                            <div className="flex items-start justify-between pb-4 border-b border-gray-800">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                            {isRankedHistory ? 'Ranked Scoring & Verification History' : 'Tournament Scoring & Match Details'}
                                        </span>
                                        <span className="text-xs text-gray-400 font-mono">
                                            {selectedTournament?.name}
                                        </span>
                                    </div>
                                    <h3 className="text-2xl font-black text-white">
                                        {getAdminPlayerDisplayName(historyPlayer)}
                                    </h3>
                                    <p className="text-xs font-mono text-yellow-400 mt-0.5">
                                        {historyPlayer.playerTag || historyPlayer.id}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setHistoryPlayer(null)}
                                    className="p-2 hover:bg-gray-800 text-gray-400 hover:text-white rounded-xl transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Stats Ribbon inside Modal */}
                            {isRankedHistory ? (
                                <div className="space-y-3 my-4">
                                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                                        <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 text-center">
                                            <p className="text-[10px] uppercase font-bold text-gray-400">Total Score</p>
                                            <p className="text-lg font-black font-mono text-yellow-400 mt-0.5">
                                                {totalScore.toLocaleString()}
                                                <span className="text-[10px] text-gray-500 font-normal ml-0.5">pts</span>
                                            </p>
                                        </div>
                                        <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 text-center">
                                            <p className="text-[10px] uppercase font-bold text-gray-400">Wins / Losses</p>
                                            <p className="text-base font-black font-mono mt-0.5">
                                                <span className="text-emerald-400">{rankedWinsCount}W</span>
                                                <span className="text-gray-500 mx-1">/</span>
                                                <span className="text-rose-400">{rankedLossesCount}L</span>
                                            </p>
                                        </div>
                                        <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 text-center">
                                            <p className="text-[10px] uppercase font-bold text-gray-400">Current Rank</p>
                                            <div className="mt-1">
                                                <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${getRankedTierBadgeClass(currentRankedDisplay)}`}>
                                                    {currentRankedDisplay}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 flex items-center justify-center">
                                            <button
                                                type="button"
                                                onClick={() => openAddRankedMatchModal(historyPlayer)}
                                                className="w-full py-2 px-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 shadow-md"
                                            >
                                                <Plus size={12} />
                                                <span>Add Match</span>
                                            </button>
                                        </div>
                                        <div className="col-span-2 sm:col-span-1 bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 flex items-center justify-center">
                                            <button
                                                onClick={handleSyncHistoryPlayer}
                                                disabled={syncingPlayer !== null}
                                                className="w-full py-2 px-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md"
                                            >
                                                <RefreshCw size={12} className={syncingPlayer ? 'animate-spin' : ''} />
                                                <span>{syncingPlayer ? 'Syncing...' : 'Sync API'}</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Verify Player Rank Controls */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-950/70 border border-gray-800 rounded-xl px-3.5 py-2.5 text-xs">
                                        <div className="flex items-center gap-2">
                                            <ShieldCheck size={14} className="text-purple-400" />
                                            <span className="text-gray-300 font-bold">Rank Verification:</span>
                                            <span className="text-gray-400">
                                                {historyPlayer.rankVerified ? 'Verified' : 'Not yet verified'}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleVerifyPlayerRank(historyPlayer, 'api')}
                                                disabled={verifyingTag !== null}
                                                className="px-2.5 py-1 bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/30 rounded-lg font-bold disabled:opacity-50"
                                            >
                                                {verifyingTag ? 'Checking...' : 'Verify from Supercell API'}
                                            </button>
                                            <select
                                                value={manualVerifyRank}
                                                onChange={(e) => setManualVerifyRank(e.target.value)}
                                                className="bg-gray-900 border border-gray-700 rounded-lg px-2 py-1 text-xs text-white"
                                            >
                                                {RANKED_TIERS.map((t) => (
                                                    <option key={t.tier} value={t.tier}>{t.tier} ({t.pointsPerWin} pts)</option>
                                                ))}
                                            </select>
                                            <button
                                                type="button"
                                                onClick={() => handleVerifyPlayerRank(historyPlayer, 'manual', manualVerifyRank)}
                                                disabled={verifyingTag !== null}
                                                className="px-2.5 py-1 bg-purple-600/20 hover:bg-purple-600/35 text-purple-300 border border-purple-500/30 rounded-lg font-bold disabled:opacity-50"
                                            >
                                                Set Rank
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 my-4">
                                    <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 text-center">
                                        <p className="text-[10px] uppercase font-bold text-gray-400">Total Score</p>
                                        <p className="text-lg font-black font-mono text-yellow-400 mt-0.5">
                                            {totalScore.toLocaleString()}
                                            <span className="text-[10px] text-gray-500 font-normal ml-0.5">pts</span>
                                        </p>
                                    </div>
                                    <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 text-center">
                                        <p className="text-[10px] uppercase font-bold text-gray-400">Eligible Battles</p>
                                        <p className="text-lg font-black font-mono text-blue-400 mt-0.5">
                                            {eligibleMatches}
                                        </p>
                                    </div>
                                    <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 text-center">
                                        <p className="text-[10px] uppercase font-bold text-gray-400">Trophies (+ / -)</p>
                                        <p className="text-sm font-black font-mono mt-0.5">
                                            <span className="text-emerald-400">+{trophiesGained}</span>
                                            <span className="text-gray-500 mx-0.5">/</span>
                                            <span className="text-rose-400">-{trophiesLost}</span>
                                        </p>
                                    </div>
                                    <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 text-center">
                                        <p className="text-[10px] uppercase font-bold text-gray-400">Excluded (Duels)</p>
                                        <p className={`text-lg font-black font-mono mt-0.5 ${excludedDuelsCount > 0 ? 'text-red-400 font-bold' : 'text-gray-500'}`}>
                                            {excludedDuelsCount}
                                        </p>
                                    </div>
                                    <div className="col-span-2 sm:col-span-1 bg-gray-950/70 border border-gray-800 rounded-xl p-2.5 flex items-center justify-center">
                                        <button
                                            onClick={handleSyncHistoryPlayer}
                                            disabled={syncingPlayer !== null}
                                            className="w-full py-2 px-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md"
                                        >
                                            <RefreshCw size={12} className={syncingPlayer ? 'animate-spin' : ''} />
                                            <span>{syncingPlayer ? 'Syncing...' : 'Sync Score'}</span>
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Brawlers Used Summary */}
                            {!isRankedHistory && brawlersList.length > 0 && (
                                <div className="mb-3 p-2.5 bg-gray-950/60 rounded-xl border border-gray-800/80">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                                        <Users size={12} className="text-indigo-400" /> Brawlers Used by Player:
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {brawlersList.map(b => (
                                            <span key={b.name} className="px-2.5 py-1 rounded-lg bg-gray-900 border border-gray-800 text-xs font-mono text-gray-300">
                                                <strong className="text-white font-sans">{b.name}</strong>: {b.matches} battles ({b.trophies >= 0 ? `+${b.trophies}` : b.trophies}🏆, {b.points >= 0 ? `+${b.points}` : b.points}pts)
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Matches Content / List */}
                            <div className="flex-1 overflow-y-auto space-y-2 pr-1 -mr-1">
                                {loadingMatches ? (
                                    <div className="py-16 text-center text-gray-400">
                                        <RefreshCw size={24} className="animate-spin mx-auto text-indigo-400 mb-2" />
                                        <p className="text-sm">Loading match history from tournament battle logs...</p>
                                    </div>
                                ) : historyError ? (
                                    <div className="p-4 bg-red-900/30 border border-red-800 rounded-xl text-red-200 text-sm text-center">
                                        {historyError}
                                    </div>
                                ) : playerMatches.length === 0 ? (
                                    <div className="py-12 text-center text-gray-400 bg-gray-950/40 rounded-xl border border-dashed border-gray-800">
                                        <Clock size={32} className="mx-auto mb-2 opacity-30 text-gray-400" />
                                        <p className="font-bold text-sm text-gray-300">No scored matches found</p>
                                        <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                                            No tournament games have been logged yet for tag <span className="font-mono text-yellow-400">{historyPlayer.playerTag || historyPlayer.id}</span>.
                                            {isRankedHistory ? ' Click "Add Match" or "Sync API" to record matches.' : ' Click "Sync Score" to fetch recent battles.'}
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {playerMatches.map((m, idx) => {
                                            const isExcluded = m.isExcluded || (m.gameMode || m.mode || '').toLowerCase().includes('duel');
                                            const pts = m.pointsAwarded !== undefined ? m.pointsAwarded : (m.score || 0);

                                            if (isRankedHistory) {
                                                const resLabel = m.matchResult || ((m.result || '').toLowerCase() === 'victory' ? 'Win' : (m.result || '').toLowerCase() === 'defeat' ? 'Loss' : (m.result || 'Match'));
                                                const isWin = resLabel.toLowerCase() === 'win' || resLabel.toLowerCase() === 'victory';
                                                const rankBefore = m.rankBeforeLabel || m.rankBeforeMatch || 'Ranked';

                                                return (
                                                    <div
                                                        key={m.id || idx}
                                                        className={`p-3.5 bg-gray-950/70 border border-gray-800 hover:border-gray-700 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                                                            isExcluded ? 'bg-red-950/20 border-red-900/40 opacity-75' : ''
                                                        }`}
                                                    >
                                                        <div className="flex items-start gap-3">
                                                            <div className="text-xs font-mono font-bold text-gray-500 w-6 text-center pt-0.5">
                                                                #{idx + 1}
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <span className={`text-[11px] px-2.5 py-0.5 rounded font-black ${
                                                                        isExcluded
                                                                            ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                                                            : isWin
                                                                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                                                                : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                                                    }`}>
                                                                        {isExcluded ? `Excluded (${resLabel})` : resLabel}
                                                                    </span>
                                                                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${getRankedTierBadgeClass(rankBefore)}`}>
                                                                        Rank Before: {rankBefore}
                                                                    </span>
                                                                    {m.brawlerName && (
                                                                        <span className="font-bold text-white text-xs">{m.brawlerName}</span>
                                                                    )}
                                                                    <span className="text-[11px] px-2 py-0.5 rounded bg-gray-800 text-gray-300 capitalize">
                                                                        {m.gameMode || 'Ranked'}
                                                                    </span>
                                                                    {m.correctedByAdmin && (
                                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                                                            Corrected
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-400 flex-wrap">
                                                                    <span className="text-gray-500 font-mono flex items-center gap-1">
                                                                        <Clock size={11} /> {formatBattleTime(m.battleTime)}
                                                                    </span>
                                                                    {m.source && (
                                                                        <span className="text-[11px] text-gray-500 font-mono">
                                                                            Source: {m.source === 'admin_manual' ? 'Manual Admin' : 'Supercell API'}
                                                                        </span>
                                                                    )}
                                                                    {m.note && (
                                                                        <span className="text-[11px] text-gray-400 italic">{m.note}</span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-3 sm:self-center shrink-0">
                                                            <div className="text-right">
                                                                <span className={`text-base font-black font-mono ${isExcluded ? 'text-gray-500' : pts > 0 ? 'text-emerald-400' : 'text-gray-400'}`}>
                                                                    {isExcluded ? '0' : pts > 0 ? `+${pts}` : pts}
                                                                </span>
                                                                <span className="text-xs text-gray-500 ml-1">pts</span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditRankedMatchModal(m)}
                                                                    className="p-1.5 bg-gray-800 hover:bg-gray-700 text-blue-300 rounded-lg border border-gray-700"
                                                                    title="Edit match entry"
                                                                >
                                                                    <Edit size={13} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleToggleExcludeRankedMatch(m)}
                                                                    className="px-2 py-1 bg-gray-800 hover:bg-gray-700 text-[11px] text-amber-300 rounded-lg border border-gray-700 font-bold"
                                                                    title={isExcluded ? 'Include match in scoring' : 'Exclude match from scoring'}
                                                                >
                                                                    {isExcluded ? 'Include' : 'Exclude'}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteRankedMatch(m)}
                                                                    className="p-1.5 bg-red-950/40 hover:bg-red-900/60 text-red-400 rounded-lg border border-red-900/50"
                                                                    title="Delete match entry"
                                                                >
                                                                    <Trash2 size={13} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            }

                                            const isGain = (m.trophyChange || 0) > 0;
                                            const isLoss = (m.trophyChange || 0) < 0;

                                            return (
                                                <div 
                                                    key={m.id || idx} 
                                                    className={`p-3.5 bg-gray-950/70 border border-gray-800 hover:border-gray-700 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                                                        isExcluded ? 'bg-red-950/20 border-red-900/40' : ''
                                                    }`}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        <div className="text-xs font-mono font-bold text-gray-500 w-6 text-center pt-0.5">
                                                            #{idx + 1}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <span className="font-bold text-white text-sm">
                                                                    {m.brawlerName || 'Brawler'}
                                                                </span>
                                                                {m.brawlerId && (
                                                                    <span className="text-[10px] text-gray-500 font-mono">
                                                                        (ID: {m.brawlerId})
                                                                    </span>
                                                                )}
                                                                <span className="text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-300 capitalize font-medium">
                                                                    {(m.gameMode || m.mode || 'Battle').replace(/([A-Z])/g, ' $1').trim()}
                                                                </span>
                                                                {isExcluded ? (
                                                                    <span className="text-[11px] px-2 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/30 font-bold">
                                                                        ❌ Excluded: {m.exclusionReason || 'Duels mode is excluded'} (0 pts)
                                                                    </span>
                                                                ) : (
                                                                    <span className={`text-[11px] px-2 py-0.5 rounded font-black tracking-wide ${
                                                                        isGain 
                                                                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                                                                            : isLoss
                                                                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                                                            : 'bg-gray-700/50 text-gray-300'
                                                                    }`}>
                                                                        {m.result || (isGain ? 'Gain' : isLoss ? 'Loss' : 'Draw')}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="flex items-center gap-3 mt-1 text-xs text-gray-400 flex-wrap">
                                                                {m.startTrophies !== undefined && m.endTrophies !== undefined && (
                                                                    <span className="font-mono text-gray-300">
                                                                        🏆 {m.startTrophies} → {m.endTrophies} ({isGain ? `+${m.trophyChange}` : m.trophyChange})
                                                                    </span>
                                                                )}
                                                                {!isExcluded && m.trophyRange && (
                                                                    <span className="text-indigo-400 font-mono text-[11px]">
                                                                        Tier: {m.trophyRange}
                                                                    </span>
                                                                )}
                                                                <span className="text-gray-500 font-mono flex items-center gap-1">
                                                                    <Clock size={11} /> {formatBattleTime(m.battleTime)}
                                                                </span>
                                                            </div>

                                                            {m.breakdown && m.breakdown.length > 0 && !isExcluded && (
                                                                <div className="text-[11px] text-gray-400 font-mono bg-gray-900/90 px-2 py-1 rounded border border-gray-800/80 mt-1.5">
                                                                    <span className="text-yellow-400 font-sans font-bold">🧮 Calculation: </span>
                                                                    {m.breakdown.map(b => `${b.trophies}🏆 @ ${b.multiplier}x (${b.range}) = ${b.points}pts`).join(' + ')}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="text-right sm:self-center shrink-0">
                                                        {isExcluded ? (
                                                            <span className="text-base font-black font-mono text-gray-500">0 pts</span>
                                                        ) : (
                                                            <>
                                                                <span className={`text-base font-black font-mono ${pts > 0 ? 'text-emerald-400' : pts < 0 ? 'text-rose-400' : 'text-gray-400'}`}>
                                                                    {pts > 0 ? `+${pts}` : pts}
                                                                </span>
                                                                <span className="text-xs text-gray-500 ml-1">pts</span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="mt-4 pt-3 border-t border-gray-800 flex justify-end">
                                <button
                                    onClick={() => setHistoryPlayer(null)}
                                    className="px-5 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-bold rounded-xl transition"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ========================================================================= */}
            {/* ADMIN ADD / EDIT RANKED MATCH MODAL */}
            {/* ========================================================================= */}
            {showRankedMatchModal && selectedTournament && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
                        <button
                            type="button"
                            onClick={() => { setShowRankedMatchModal(false); setEditingRankedMatch(null); }}
                            className="absolute top-4 right-4 text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-gray-800"
                        >
                            <X size={18} />
                        </button>

                        <h3 className="text-lg font-black text-white flex items-center gap-2 mb-1">
                            <Swords size={18} className="text-purple-400" />
                            {editingRankedMatch ? 'Correct Ranked Match Entry' : 'Record Ranked Match Result'}
                        </h3>
                        <p className="text-xs text-gray-400 mb-4">
                            Points are automatically calculated from the player&apos;s rank before the match.
                        </p>

                        {rankedActionError && (
                            <div className="mb-3 p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
                                {rankedActionError}
                            </div>
                        )}

                        <form onSubmit={handleSaveRankedMatch} className="space-y-3.5 text-sm">
                            <div>
                                <label className="block text-xs font-bold text-gray-300 mb-1">Player ID / Tag</label>
                                {leaderboards[selectedTournament.id]?.length > 0 && !editingRankedMatch ? (
                                    <select
                                        value={rankedForm.playerTag}
                                        onChange={(e) => {
                                            const chosen = e.target.value;
                                            const found = (leaderboards[selectedTournament.id] || []).find(p => (p.playerTag || p.id) === chosen);
                                            setRankedForm(prev => ({
                                                ...prev,
                                                playerTag: chosen,
                                                rankBeforeMatch: found?.currentRankedTier || prev.rankBeforeMatch
                                            }));
                                        }}
                                        required
                                        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-white text-sm"
                                    >
                                        <option value="">Select registered player...</option>
                                        {(leaderboards[selectedTournament.id] || []).map(p => {
                                            const tag = p.playerTag || p.id;
                                            return (
                                                <option key={tag} value={tag}>
                                                    {getAdminPlayerDisplayName(p)} ({tag})
                                                </option>
                                            );
                                        })}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        value={rankedForm.playerTag}
                                        onChange={(e) => setRankedForm(prev => ({ ...prev, playerTag: e.target.value }))}
                                        disabled={Boolean(editingRankedMatch)}
                                        required
                                        placeholder="#PLAYER123"
                                        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-white font-mono disabled:opacity-60"
                                    />
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-300 mb-1">Match Result</label>
                                    <select
                                        value={rankedForm.result}
                                        onChange={(e) => setRankedForm(prev => ({ ...prev, result: e.target.value }))}
                                        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-white"
                                    >
                                        <option value="Win">Win</option>
                                        <option value="Loss">Loss</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-300 mb-1">Rank Before Match</label>
                                    <select
                                        value={rankedForm.rankBeforeMatch}
                                        onChange={(e) => setRankedForm(prev => ({ ...prev, rankBeforeMatch: e.target.value }))}
                                        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-white"
                                    >
                                        {RANKED_TIERS.map((t) => (
                                            <option key={t.tier} value={t.tier}>
                                                {t.tier} ({t.pointsPerWin} pts/win)
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-300 mb-1">Match Timestamp</label>
                                <input
                                    type="datetime-local"
                                    value={rankedForm.matchTimestamp}
                                    onChange={(e) => setRankedForm(prev => ({ ...prev, matchTimestamp: e.target.value }))}
                                    required
                                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-white text-xs"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-300 mb-1">Brawler (Optional)</label>
                                    <input
                                        type="text"
                                        value={rankedForm.brawlerName}
                                        onChange={(e) => setRankedForm(prev => ({ ...prev, brawlerName: e.target.value }))}
                                        placeholder="e.g. Melodie"
                                        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-white text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-300 mb-1">Note (Optional)</label>
                                    <input
                                        type="text"
                                        value={rankedForm.note}
                                        onChange={(e) => setRankedForm(prev => ({ ...prev, note: e.target.value }))}
                                        placeholder="e.g. Verified screenshot"
                                        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-white text-xs"
                                    />
                                </div>
                            </div>

                            <div className="bg-gray-950 border border-gray-800 rounded-xl p-3 flex items-center justify-between text-xs">
                                <span className="text-gray-400">Calculated Tournament Points:</span>
                                <strong className="text-base font-mono text-yellow-400">
                                    +{previewRankedMatchPoints(rankedForm.rankBeforeMatch, rankedForm.result)} pts
                                </strong>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => { setShowRankedMatchModal(false); setEditingRankedMatch(null); }}
                                    className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold rounded-xl"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={rankedActionLoading}
                                    className="px-5 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-black rounded-xl"
                                >
                                    {rankedActionLoading ? 'Saving...' : (editingRankedMatch ? 'Update & Recalculate' : 'Record Match')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {showPasswordModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative">
                        <button 
                            onClick={() => setShowPasswordModal(false)}
                            className="absolute top-5 right-5 text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-800 transition-colors"
                        >
                            <X size={20} />
                        </button>

                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-2.5 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-yellow-500">
                                <KeyRound size={22} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-white">Change Admin Password</h3>
                                <p className="text-xs text-gray-400">Update the Firebase authentication password</p>
                            </div>
                        </div>

                        {passwordModalError && (
                            <div className="mb-4 bg-rose-500/10 border border-rose-500/30 text-rose-300 p-3 rounded-xl text-xs flex items-center gap-2">
                                <AlertCircle size={16} className="shrink-0 text-rose-400" />
                                <span>{passwordModalError}</span>
                            </div>
                        )}

                        {passwordModalSuccess && (
                            <div className="mb-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-3 rounded-xl text-xs flex items-center gap-2">
                                <Check size={16} className="shrink-0 text-emerald-400" />
                                <span>{passwordModalSuccess}</span>
                            </div>
                        )}

                        <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                                    Current Password (Optional if recent)
                                </label>
                                <input
                                    type={showNewPassword ? 'text' : 'password'}
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    placeholder="Enter current password if prompted"
                                    className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                                        New Password
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setShowNewPassword(!showNewPassword)}
                                        className="text-xs text-gray-400 hover:text-white flex items-center gap-1"
                                    >
                                        {showNewPassword ? <EyeOff size={12} /> : <Eye size={12} />}
                                        <span>{showNewPassword ? 'Hide' : 'Show'}</span>
                                    </button>
                                </div>
                                <input
                                    type={showNewPassword ? 'text' : 'password'}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="Minimum 8 characters"
                                    className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                    required
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                                    Confirm New Password
                                </label>
                                <input
                                    type={showNewPassword ? 'text' : 'password'}
                                    value={confirmNewPassword}
                                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                                    placeholder="Re-enter new password"
                                    className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-yellow-500 focus:outline-none"
                                    required
                                />
                            </div>

                            <div className="pt-2 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowPasswordModal(false)}
                                    className="flex-1 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm font-bold rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={passwordModalSubmitting}
                                    className="flex-1 px-4 py-2.5 bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-black text-sm font-black rounded-xl transition-all shadow-lg shadow-yellow-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {passwordModalSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                                    <span>{passwordModalSubmitting ? 'Updating...' : 'Update Password'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminDashboard;
