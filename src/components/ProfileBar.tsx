import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  Copy,
  Pencil,
  Trash2,
  Star,
  Lock,
  Unlock,
  History,
  GitCompare,
  ArrowDownToLine,
  Download,
  Upload,
  Check,
  AlertTriangle,
  X,
  Info,
  RotateCcw,
  Folders,
  Layers,
} from 'lucide-react';
import {
  CalibrationProfile,
  CopyScope,
  ImportedProfileCandidate,
  compareProfiles,
  parseImportedProfilesFile,
} from '../profileStorage';

interface ProfileBarProps {
  profiles: CalibrationProfile[];
  activeProfile: CalibrationProfile;
  defaultProfileId: string | null;
  saveStatus: 'saved' | 'saving';
  statusMessage: { type: 'success' | 'error' | 'info'; text: string } | null;
  onDismissStatusMessage: () => void;
  onShowStatusMessage: (type: 'success' | 'error' | 'info', text: string) => void;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (name: string, mode: 'defaults' | 'copy') => void;
  onDuplicateProfile: () => void;
  onRenameProfile: (newName: string) => void;
  onDeleteProfile: () => void;
  onSetDefaultProfile: () => void;
  onToggleLockProfile: () => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onCopyFromProfile: (sourceProfileId: string, scope: CopyScope) => void;
  onExportSingle: () => void;
  onExportAll: () => void;
  onImportCandidates: (candidates: ImportedProfileCandidate[]) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onRevertActive: () => void;
  canRevert: boolean;
  onResetAll: () => void;
  modifiedItemsCount: number;
}

export const ProfileBar: React.FC<ProfileBarProps> = ({
  profiles,
  activeProfile,
  defaultProfileId,
  saveStatus,
  statusMessage,
  onDismissStatusMessage,
  onShowStatusMessage,
  onSelectProfile,
  onCreateProfile,
  onDuplicateProfile,
  onRenameProfile,
  onDeleteProfile,
  onSetDefaultProfile,
  onToggleLockProfile,
  onRestoreSnapshot,
  onCopyFromProfile,
  onExportSingle,
  onExportAll,
  onImportCandidates,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onRevertActive,
  canRevert,
  onResetAll,
  modifiedItemsCount,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Modal states (no native window.alert/confirm/prompt)
  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMode, setNewMode] = useState<'defaults' | 'copy'>('copy');

  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameText, setRenameText] = useState('');

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const [showCopyModal, setShowCopyModal] = useState(false);
  const [copySourceId, setCopySourceId] = useState('');
  const [copyScope, setCopyScope] = useState<CopyScope>('all');

  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareTargetId, setCompareTargetId] = useState('');

  const isDefault = activeProfile.id === defaultProfileId;
  const isLocked = activeProfile.isLocked;
  const otherProfiles = profiles.filter((p) => p.id !== activeProfile.id);

  // Keep modal target IDs valid if profiles list changes
  useEffect(() => {
    if (showCopyModal && !otherProfiles.some((p) => p.id === copySourceId)) {
      setCopySourceId(otherProfiles[0]?.id || '');
    }
    if (showCompareModal && !otherProfiles.some((p) => p.id === compareTargetId)) {
      setCompareTargetId(otherProfiles[0]?.id || '');
    }
  }, [profiles, activeProfile.id, showCopyModal, showCompareModal, copySourceId, compareTargetId]);

  const handleOpenNew = () => {
    setNewName('');
    setNewMode('copy');
    setShowNewModal(true);
  };

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateProfile(trimmed, newMode);
    setShowNewModal(false);
  };

  const handleOpenRename = () => {
    setRenameText(activeProfile.name);
    setShowRenameModal(true);
  };

  const handleSubmitRename = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameText.trim();
    if (!trimmed) return;
    onRenameProfile(trimmed);
    setShowRenameModal(false);
  };

  const handleOpenCopy = () => {
    if (isLocked || otherProfiles.length === 0) return;
    setCopySourceId(otherProfiles[0].id);
    setCopyScope('all');
    setShowCopyModal(true);
  };

  const handleSubmitCopy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!copySourceId) return;
    onCopyFromProfile(copySourceId, copyScope);
    setShowCopyModal(false);
  };

  const handleOpenCompare = () => {
    if (otherProfiles.length === 0) return;
    setCompareTargetId(otherProfiles[0].id);
    setShowCompareModal(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = String(ev.target?.result || '');
        const parsed = JSON.parse(text);
        const candidates = parseImportedProfilesFile(parsed);
        if (!candidates || candidates.length === 0) {
          onShowStatusMessage(
            'error',
            'Invalid file. Choose a profile, all-profiles bundle, or calibration JSON file.'
          );
          return;
        }
        onImportCandidates(candidates);
      } catch {
        onShowStatusMessage('error', 'Failed to read JSON file. Please check the file format.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const compareTarget = profiles.find((p) => p.id === compareTargetId);
  const diffResult = compareTarget
    ? compareProfiles(activeProfile.values, compareTarget.values)
    : null;

  return (
    <>
      {/* Hidden file input for Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="sticky top-0 z-20 bg-stone-900/95 backdrop-blur-md border-b border-stone-800 p-3 sm:p-4 space-y-2.5 shadow-md">
        {/* Top Row: Profile Selector Dropdown + Active Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="p-1.5 bg-amber-500/20 text-amber-400 rounded-lg shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="calibration-profile-select">
                Active Calibration Profile
              </label>
              <select
                id="calibration-profile-select"
                value={activeProfile.id}
                onChange={(e) => onSelectProfile(e.target.value)}
                className="min-w-[160px] max-w-full flex-1 sm:flex-none px-2.5 py-1.5 bg-stone-850 border border-stone-700 rounded-lg text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                {profiles.map((p) => {
                  const flags = [
                    p.id === activeProfile.id ? '●' : '',
                    p.id === defaultProfileId ? '★ Default' : '',
                    p.isLocked ? '🔒 Locked' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <option key={p.id} value={p.id} className="bg-stone-900 text-stone-100">
                      {p.name}
                      {flags ? `  (${flags})` : ''}
                    </option>
                  );
                })}
              </select>

              {isDefault && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono rounded bg-amber-500/15 text-amber-300 border border-amber-500/35 shrink-0">
                  <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                  <span>Default</span>
                </span>
              )}

              {modifiedItemsCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-stone-800 text-stone-300 border border-stone-700 shrink-0">
                  {modifiedItemsCount} custom
                </span>
              )}
            </div>
          </div>

          {/* Lock / Unlock Padlock */}
          <button
            type="button"
            onClick={onToggleLockProfile}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-mono text-xs font-bold border cursor-pointer transition shrink-0 ${
              isLocked
                ? 'bg-red-950/60 hover:bg-red-900/60 text-red-300 border-red-700/70'
                : 'bg-stone-800 hover:bg-stone-750 text-stone-300 border-stone-700'
            }`}
            title={
              isLocked
                ? 'Profile is locked. Click to unlock and allow edits.'
                : 'Lock this profile to prevent accidental edits.'
            }
          >
            {isLocked ? (
              <>
                <Lock className="w-3.5 h-3.5 text-red-400" />
                <span>Locked</span>
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5 text-stone-400" />
                <span>Lock</span>
              </>
            )}
          </button>
        </div>

        {/* Profile Management Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleOpenNew}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-mono font-bold text-[11px] cursor-pointer transition shadow-sm"
            title="Create a new calibration profile"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>

          <button
            type="button"
            onClick={onDuplicateProfile}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 font-mono text-[11px] cursor-pointer transition"
            title="Duplicate the active profile"
          >
            <Copy className="w-3 h-3" />
            <span>Duplicate</span>
          </button>

          <button
            type="button"
            onClick={handleOpenRename}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 font-mono text-[11px] cursor-pointer transition"
            title="Rename the active profile"
          >
            <Pencil className="w-3 h-3" />
            <span>Rename</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            disabled={profiles.length <= 1}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-mono text-[11px] border transition ${
              profiles.length <= 1
                ? 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-50'
                : 'bg-stone-800 hover:bg-red-950/50 text-stone-300 hover:text-red-300 border-stone-700 hover:border-red-800/70 cursor-pointer'
            }`}
            title={
              profiles.length <= 1
                ? 'Cannot delete the last remaining profile'
                : 'Delete the active profile'
            }
          >
            <Trash2 className="w-3 h-3" />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={onSetDefaultProfile}
            disabled={isDefault}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-mono text-[11px] border transition ${
              isDefault
                ? 'bg-amber-500/10 text-amber-300/80 border-amber-500/30 cursor-default'
                : 'bg-stone-800 hover:bg-amber-500/15 text-stone-200 hover:text-amber-300 border-stone-700 hover:border-amber-500/40 cursor-pointer'
            }`}
            title={
              isDefault
                ? 'This profile loads automatically after login'
                : 'Load this profile automatically after login'
            }
          >
            <Star className={`w-3 h-3 ${isDefault ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span>{isDefault ? 'Default profile' : 'Set as default'}</span>
          </button>
        </div>

        {/* Auto-Save Status Line */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono bg-stone-950/70 border border-stone-800 rounded-lg px-2.5 py-1.5">
          {isLocked ? (
            <span className="flex items-center gap-1.5 text-red-300">
              <Lock className="w-3 h-3 shrink-0" />
              <span>
                Profile <strong className="text-red-200">{activeProfile.name}</strong>: locked —
                unlock to edit
              </span>
            </span>
          ) : saveStatus === 'saving' ? (
            <span className="flex items-center gap-1.5 text-amber-300">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
              <span>
                Profile <strong className="text-amber-200">{activeProfile.name}</strong>: saving
                changes…
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-emerald-300">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>
                Profile <strong className="text-emerald-200">{activeProfile.name}</strong>: all
                changes saved automatically ✓ ({activeProfile.lastSavedTime})
              </span>
            </span>
          )}
        </div>

        {/* Editing History, Copy/Compare & Backup Actions */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo || isLocked}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg font-mono text-[11px] border transition ${
              canUndo && !isLocked
                ? 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 cursor-pointer'
                : 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-45'
            }`}
            title="Undo (Ctrl+Z)"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Undo</span>
          </button>

          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo || isLocked}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg font-mono text-[11px] border transition ${
              canRedo && !isLocked
                ? 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 cursor-pointer'
                : 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-45'
            }`}
            title="Redo (Ctrl+Shift+Z)"
          >
            <RotateCcw className="w-3 h-3 -scale-x-100" />
            <span>Redo</span>
          </button>

          <button
            type="button"
            onClick={onRevertActive}
            disabled={!canRevert || isLocked}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg font-mono text-[11px] border transition ${
              canRevert && !isLocked
                ? 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 cursor-pointer'
                : 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-45'
            }`}
            title="Revert this profile back to the values it had when opened"
          >
            <span>Revert</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 font-mono text-[11px] cursor-pointer transition"
            title="Restore a previous auto-saved version of this profile (last 10)"
          >
            <History className="w-3 h-3 text-cyan-400" />
            <span>Restore ({activeProfile.snapshots.length})</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCopy}
            disabled={isLocked || otherProfiles.length === 0}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg font-mono text-[11px] border transition ${
              !isLocked && otherProfiles.length > 0
                ? 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 cursor-pointer'
                : 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-45'
            }`}
            title="Copy selected values from another profile into this profile"
          >
            <ArrowDownToLine className="w-3 h-3 text-amber-400" />
            <span>Copy from…</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCompare}
            disabled={otherProfiles.length === 0}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg font-mono text-[11px] border transition ${
              otherProfiles.length > 0
                ? 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 cursor-pointer'
                : 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-45'
            }`}
            title="Compare this profile against another profile"
          >
            <GitCompare className="w-3 h-3 text-cyan-400" />
            <span>Compare…</span>
          </button>

          <button
            type="button"
            onClick={onResetAll}
            disabled={isLocked}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg font-mono text-[11px] border transition ml-auto ${
              isLocked
                ? 'bg-stone-900 text-stone-600 border-stone-850 cursor-not-allowed opacity-45'
                : 'bg-stone-900 hover:bg-red-950/40 text-stone-400 hover:text-red-300 border-stone-800 hover:border-red-800/70 cursor-pointer'
            }`}
            title="Reset ALL values in the active profile to original factory defaults"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset ALL to original</span>
          </button>
        </div>

        {/* Backup Export / Import Row */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-800/80">
          <button
            type="button"
            onClick={onExportSingle}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-750 text-stone-300 border border-stone-700 font-mono text-[11px] cursor-pointer transition"
            title="Download this profile as a JSON file"
          >
            <Download className="w-3 h-3" />
            <span>Export Profile</span>
          </button>

          <button
            type="button"
            onClick={onExportAll}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-750 text-stone-300 border border-stone-700 font-mono text-[11px] cursor-pointer transition"
            title="Download all profiles in a single JSON backup file"
          >
            <Folders className="w-3 h-3" />
            <span>Export ALL</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-750 text-stone-300 border border-stone-700 font-mono text-[11px] cursor-pointer transition"
            title="Import a single profile, all-profiles bundle, or legacy calibration JSON file"
          >
            <Upload className="w-3 h-3" />
            <span>Import</span>
          </button>

          <span className="flex items-center gap-1 text-[10px] font-mono text-stone-400 ml-1">
            <Info className="w-3 h-3 text-amber-400/80 shrink-0" />
            <span>
              Profiles live in this browser on this computer. Export a backup after final
              calibration.
            </span>
          </span>
        </div>

        {/* Inline Status Message (replaces native alerts) */}
        {statusMessage && (
          <div
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[11px] font-mono border ${
              statusMessage.type === 'error'
                ? 'bg-red-950/60 border-red-700/60 text-red-200'
                : statusMessage.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
                : 'bg-cyan-950/50 border-cyan-700/50 text-cyan-200'
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              {statusMessage.type === 'error' ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-400" />
              ) : (
                <Info className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </span>
            <button
              type="button"
              onClick={onDismissStatusMessage}
              className="p-0.5 rounded hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Modal: Create New Profile */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitNew}
            className="bg-stone-900 border border-stone-700 rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4 font-mono"
          >
            <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
              <h3 className="text-sm font-bold text-amber-400">New Calibration Profile</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-stone-400 mb-1">Profile Name</label>
              <input
                type="text"
                autoFocus
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Green Form, Backup Printer, Copy 2"
                className="w-full px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-2">
              <p className="text-[11px] text-stone-400">Start with:</p>
              <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-stone-950 border border-stone-800 cursor-pointer text-xs text-stone-200">
                <input
                  type="radio"
                  name="newProfileMode"
                  checked={newMode === 'copy'}
                  onChange={() => setNewMode('copy')}
                  className="text-amber-500 focus:ring-amber-500"
                />
                <span>
                  Copy current profile (<strong>{activeProfile.name}</strong>)
                </span>
              </label>
              <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-stone-950 border border-stone-800 cursor-pointer text-xs text-stone-200">
                <input
                  type="radio"
                  name="newProfileMode"
                  checked={newMode === 'defaults'}
                  onChange={() => setNewMode('defaults')}
                  className="text-amber-500 focus:ring-amber-500"
                />
                <span>Start from factory defaults</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newName.trim()}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-bold text-xs cursor-pointer"
              >
                Create Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Rename Profile */}
      {showRenameModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRename}
            className="bg-stone-900 border border-stone-700 rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4 font-mono"
          >
            <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
              <h3 className="text-sm font-bold text-amber-400">Rename Profile</h3>
              <button
                type="button"
                onClick={() => setShowRenameModal(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-stone-400 mb-1">New Name</label>
              <input
                type="text"
                autoFocus
                required
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
                className="w-full px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRenameModal(false)}
                className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!renameText.trim()}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-bold text-xs cursor-pointer"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Delete Confirmation */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-red-800/70 rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4 font-mono">
            <div className="flex items-center gap-2 text-red-400 border-b border-stone-800 pb-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-bold">Delete Profile?</h3>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              Delete profile <strong className="text-white">{activeProfile.name}</strong> and its
              saved version history? This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProfile();
                  setShowDeleteModal(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer"
              >
                Delete Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Restore Previous Version (last 10 snapshots) */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-700 rounded-xl shadow-2xl w-full max-w-lg p-5 space-y-4 font-mono max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-cyan-400">
                  Restore Previous Version — {activeProfile.name}
                </h3>
                <p className="text-[10px] text-stone-400">
                  Last 10 automatic snapshots for this profile
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isLocked && (
              <div className="text-[11px] bg-red-950/50 border border-red-800/60 text-red-200 rounded-lg px-3 py-2">
                Unlock this profile before restoring a previous version.
              </div>
            )}

            <div className="overflow-y-auto space-y-2 flex-1 pr-1">
              {activeProfile.snapshots.length === 0 ? (
                <p className="text-xs text-stone-400 py-6 text-center">
                  No previous versions yet. As you make changes, up to 10 snapshots are saved here
                  automatically.
                </p>
              ) : (
                activeProfile.snapshots.map((snap, idx) => (
                  <div
                    key={snap.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-stone-950 border border-stone-800"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-stone-200 font-bold flex items-center gap-2">
                        <span>{snap.timeLabel}</span>
                        <span className="text-[10px] font-normal text-stone-400">
                          #{idx + 1} — {snap.label}
                        </span>
                      </div>
                      <div className="text-[10px] text-stone-400 mt-0.5">
                        X {snap.values.globalOffsetX.toFixed(2)} mm · Y{' '}
                        {snap.values.globalOffsetY.toFixed(2)} mm · Strip{' '}
                        {snap.values.originXOffsetCm.toFixed(2)} cm · Fonts{' '}
                        {snap.values.normalFontSizePt}/{snap.values.titleFontSizePt}/
                        {snap.values.netFontSizePt} pt
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        onRestoreSnapshot(snap.id);
                        setShowHistoryModal(false);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition ${
                        isLocked
                          ? 'bg-stone-800 text-stone-600 cursor-not-allowed'
                          : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 cursor-pointer'
                      }`}
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Copy Values From Another Profile */}
      {showCopyModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitCopy}
            className="bg-stone-900 border border-stone-700 rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4 font-mono"
          >
            <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
              <h3 className="text-sm font-bold text-amber-400">
                Copy Values into “{activeProfile.name}”
              </h3>
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-stone-400 mb-1">Source Profile</label>
              <select
                value={copySourceId}
                onChange={(e) => setCopySourceId(e.target.value)}
                className="w-full px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
              >
                {otherProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] text-stone-400">What to copy:</p>
              {(
                [
                  { id: 'all', label: 'Everything (all offsets, fonts, toggles & locks)' },
                  { id: 'positions', label: 'Only per-item positions (dx / dy)' },
                  { id: 'fonts', label: 'Only font sizes, scale & spacing mode' },
                  { id: 'globals', label: 'Only global offsets (Global X, Y & Sprocket Strip)' },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.id}
                  className="flex items-center gap-2.5 p-2 rounded-lg bg-stone-950 border border-stone-800 cursor-pointer text-[11px] text-stone-200"
                >
                  <input
                    type="radio"
                    name="copyScope"
                    checked={copyScope === opt.id}
                    onChange={() => setCopyScope(opt.id)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer"
              >
                Copy Values
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Compare Profiles */}
      {showCompareModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-700 rounded-xl shadow-2xl w-full max-w-2xl p-5 space-y-4 font-mono max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
              <h3 className="text-sm font-bold text-cyan-400">Compare Profiles</h3>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-stone-400">Comparing</span>
              <span className="px-2 py-1 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35 font-bold">
                {activeProfile.name}
              </span>
              <span className="text-stone-400">with</span>
              <select
                value={compareTargetId}
                onChange={(e) => setCompareTargetId(e.target.value)}
                className="px-2.5 py-1 bg-stone-950 border border-stone-700 rounded-lg text-xs text-cyan-300 font-bold focus:outline-none focus:border-cyan-500"
              >
                {otherProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-y-auto flex-1 space-y-3 pr-1">
              {diffResult &&
              diffResult.globals.length === 0 &&
              diffResult.itemDiffs.length === 0 ? (
                <div className="py-8 text-center text-xs text-emerald-300">
                  No differences in offsets, font sizes, or item adjustments.
                </div>
              ) : (
                <>
                  {diffResult && diffResult.globals.length > 0 && (
                    <div className="space-y-1.5">
                      <h4 className="text-[11px] font-bold text-stone-300 uppercase">
                        Global & Font Differences ({diffResult.globals.length})
                      </h4>
                      <div className="overflow-x-auto border border-stone-800 rounded-lg">
                        <table className="w-full text-[11px]">
                          <thead className="bg-stone-950 text-stone-400">
                            <tr>
                              <th className="text-left py-1.5 px-2.5">Setting</th>
                              <th className="text-right py-1.5 px-2.5 text-amber-300">
                                {activeProfile.name}
                              </th>
                              <th className="text-right py-1.5 px-2.5 text-cyan-300">
                                {compareTarget?.name}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-800">
                            {diffResult.globals.map((g) => (
                              <tr key={g.label} className="bg-stone-900">
                                <td className="py-1.5 px-2.5 text-stone-300">{g.label}</td>
                                <td className="py-1.5 px-2.5 text-right text-amber-200">{g.a}</td>
                                <td className="py-1.5 px-2.5 text-right text-cyan-200">{g.b}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {diffResult && diffResult.itemDiffs.length > 0 && (
                    <div className="space-y-1.5">
                      <h4 className="text-[11px] font-bold text-stone-300 uppercase">
                        Item Differences ({diffResult.itemDiffs.length})
                      </h4>
                      <div className="overflow-x-auto border border-stone-800 rounded-lg">
                        <table className="w-full text-[11px]">
                          <thead className="bg-stone-950 text-stone-400">
                            <tr>
                              <th className="text-left py-1.5 px-2">Item</th>
                              <th className="text-right py-1.5 px-2 text-amber-300">dX</th>
                              <th className="text-right py-1.5 px-2 text-amber-300">dY</th>
                              <th className="text-right py-1.5 px-2 text-amber-300">dPt</th>
                              <th className="text-right py-1.5 px-2 text-cyan-300">dX</th>
                              <th className="text-right py-1.5 px-2 text-cyan-300">dY</th>
                              <th className="text-right py-1.5 px-2 text-cyan-300">dPt</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-800">
                            {diffResult.itemDiffs.map((row) => (
                              <tr key={row.id} className="bg-stone-900">
                                <td className="py-1.5 px-2">
                                  <div className="text-stone-200 font-bold">{row.id}</div>
                                  <div className="text-[9px] text-stone-500 truncate max-w-[120px]">
                                    {row.label}
                                  </div>
                                </td>
                                <td
                                  className={`py-1.5 px-2 text-right ${
                                    row.dxA !== row.dxB ? 'text-amber-300 font-bold' : 'text-stone-500'
                                  }`}
                                >
                                  {row.dxA.toFixed(1)}
                                </td>
                                <td
                                  className={`py-1.5 px-2 text-right ${
                                    row.dyA !== row.dyB ? 'text-amber-300 font-bold' : 'text-stone-500'
                                  }`}
                                >
                                  {row.dyA.toFixed(1)}
                                </td>
                                <td
                                  className={`py-1.5 px-2 text-right ${
                                    row.dptA !== row.dptB
                                      ? 'text-amber-300 font-bold'
                                      : 'text-stone-500'
                                  }`}
                                >
                                  {row.dptA.toFixed(1)}
                                </td>
                                <td
                                  className={`py-1.5 px-2 text-right ${
                                    row.dxA !== row.dxB ? 'text-cyan-300 font-bold' : 'text-stone-500'
                                  }`}
                                >
                                  {row.dxB.toFixed(1)}
                                </td>
                                <td
                                  className={`py-1.5 px-2 text-right ${
                                    row.dyA !== row.dyB ? 'text-cyan-300 font-bold' : 'text-stone-500'
                                  }`}
                                >
                                  {row.dyB.toFixed(1)}
                                </td>
                                <td
                                  className={`py-1.5 px-2 text-right ${
                                    row.dptA !== row.dptB ? 'text-cyan-300 font-bold' : 'text-stone-500'
                                  }`}
                                >
                                  {row.dptB.toFixed(1)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface ImportConflictModalProps {
  candidateName: string;
  suggestedNewName: string;
  remainingCount: number;
  onReplace: () => void;
  onKeepBoth: () => void;
  onCancelAll: () => void;
}

export const ImportConflictModal: React.FC<ImportConflictModalProps> = ({
  candidateName,
  suggestedNewName,
  remainingCount,
  onReplace,
  onKeepBoth,
  onCancelAll,
}) => (
  <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="bg-stone-900 border border-amber-500/60 rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4 font-mono">
      <div className="flex items-center gap-2 text-amber-400 border-b border-stone-800 pb-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <h3 className="text-sm font-bold">Profile Name Already Exists</h3>
      </div>
      <p className="text-xs text-stone-300 leading-relaxed">
        A profile named <strong className="text-white">{candidateName}</strong> already exists on
        this computer. Would you like to replace it or import as a copy named{' '}
        <strong className="text-amber-300">{suggestedNewName}</strong>?
      </p>
      {remainingCount > 1 && (
        <p className="text-[10px] text-stone-400">
          {remainingCount - 1} more profile(s) remaining in this import.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancelAll}
          className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer mr-auto"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onKeepBoth}
          className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 border border-amber-500/40 font-bold text-xs cursor-pointer"
        >
          Import as “{suggestedNewName}”
        </button>
        <button
          type="button"
          onClick={onReplace}
          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer"
        >
          Replace Existing
        </button>
      </div>
    </div>
  </div>
);

interface ResetProfileConfirmModalProps {
  profileName: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ResetProfileConfirmModal: React.FC<ResetProfileConfirmModalProps> = ({
  profileName,
  onConfirm,
  onCancel,
}) => (
  <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="bg-stone-900 border border-red-800/70 rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4 font-mono">
      <div className="flex items-center gap-2 text-red-400 border-b border-stone-800 pb-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <h3 className="text-sm font-bold">Reset Active Profile?</h3>
      </div>
      <p className="text-xs text-stone-300 leading-relaxed">
        Reset ALL items, offsets, and font settings inside profile{' '}
        <strong className="text-white">{profileName}</strong> back to original factory defaults?
      </p>
      <p className="text-[10px] text-stone-400">
        Other profiles will not be affected. A snapshot of the current values will be saved so you
        can restore them later.
      </p>
      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer"
        >
          Reset Profile
        </button>
      </div>
    </div>
  </div>
);
