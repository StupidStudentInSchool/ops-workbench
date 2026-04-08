'use client';

import { useState, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  FileText, Upload, Download, Trash2, ChevronLeft, 
  File, FileImage, FileSpreadsheet, Loader2, FolderOpen,
  Search, RefreshCw
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

interface Contract {
  id: number;
  name: string;
  description: string | null;
  category: string;
  file_key: string;
  file_name: string;
  file_size: number;
  file_type: string | null;
  sort_order: number;
  is_active: boolean;
  downloadUrl?: string | null;
  created_at: string;
  updated_at: string;
}

const categoryLabels: Record<string, string> = {
  'general': '通用合同',
  'employment': '劳动合同',
  'service': '服务合同',
  'sales': '销售合同',
  'lease': '租赁合同',
  'nda': '保密协议',
  'other': '其他',
};

// 格式化文件大小
function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 获取文件图标
function getFileIcon(fileType: string | null) {
  if (!fileType) return <File className="w-8 h-8 text-gray-400" />;
  if (fileType.includes('image')) return <FileImage className="w-8 h-8 text-blue-400" />;
  if (fileType.includes('spreadsheet') || fileType.includes('excel')) return <FileSpreadsheet className="w-8 h-8 text-green-400" />;
  return <FileText className="w-8 h-8 text-orange-400" />;
}

export default function ContractsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'general',
  });

  // 登录检查
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      const confirmed = confirm('此功能需要登录后才能使用，是否前往登录？');
      if (confirmed) {
        router.push('/admin');
      } else {
        router.push('/');
      }
    }
  }, [isAuthenticated, authLoading, router]);

  // 加载合同列表
  const loadContracts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('withUrl', 'true');
      if (selectedCategory) {
        params.append('category', selectedCategory);
      }
      
      const res = await fetch(`/api/contracts?${params.toString()}`);
      const json = await res.json();
      if (json.data) {
        setContracts(json.data);
      }
    } catch (e) {
      console.error('加载合同列表失败:', e);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory]);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  // 上传合同
  const handleUpload = async () => {
    if (!selectedFile || !formData.name) {
      alert('请选择文件并填写名称');
      return;
    }

    setUploading(true);
    try {
      const uploadFormData = new FormData();
      uploadFormData.append('file', selectedFile);
      uploadFormData.append('name', formData.name);
      uploadFormData.append('description', formData.description);
      uploadFormData.append('category', formData.category);

      const res = await fetch('/api/contracts', {
        method: 'POST',
        body: uploadFormData,
      });

      const json = await res.json();
      if (json.error) {
        alert('上传失败: ' + json.error);
      } else {
        setUploadDialogOpen(false);
        setSelectedFile(null);
        setFormData({ name: '', description: '', category: 'general' });
        loadContracts();
      }
    } catch (e) {
      alert('上传失败，请重试');
    } finally {
      setUploading(false);
    }
  };

  // 下载合同
  const handleDownload = async (contract: Contract) => {
    if (!contract.downloadUrl) {
      // 重新获取下载链接
      try {
        const res = await fetch(`/api/contracts?withUrl=true`);
        const json = await res.json();
        const item = json.data?.find((c: Contract) => c.id === contract.id);
        if (item?.downloadUrl) {
          downloadFile(item.downloadUrl, contract.file_name);
        } else {
          alert('无法获取下载链接');
        }
      } catch {
        alert('下载失败，请重试');
      }
      return;
    }
    
    downloadFile(contract.downloadUrl, contract.file_name);
  };

  // 下载文件
  const downloadFile = async (url: string, filename: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      link.click();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      alert('下载失败，请重试');
    }
  };

  // 删除合同
  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`确定要删除合同"${name}"吗？此操作不可恢复。`)) {
      return;
    }

    try {
      const res = await fetch(`/api/contracts?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.error) {
        alert('删除失败: ' + json.error);
      } else {
        loadContracts();
      }
    } catch {
      alert('删除失败，请重试');
    }
  };

  // 过滤合同
  const filteredContracts = contracts.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.description && c.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // 按分类分组
  const groupedContracts = filteredContracts.reduce((acc, contract) => {
    const cat = contract.category || 'general';
    if (!acc[cat]) {
      acc[cat] = [];
    }
    acc[cat].push(contract);
    return acc;
  }, {} as Record<string, Contract[]>);

  // 登录状态检查中的 loading
  if (authLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon">
                <ChevronLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">常用合同</h1>
              <p className="text-sm text-muted-foreground mt-1">
                管理和下载常用合同模板
              </p>
            </div>
          </div>
          <Button onClick={() => setUploadDialogOpen(true)} className="gap-2">
            <Upload className="w-4 h-4" />
            上传合同
          </Button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-4 mb-6">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="搜索合同..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant={selectedCategory === '' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory('')}
            >
              全部
            </Button>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <Button
                key={key}
                variant={selectedCategory === key ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedCategory(key)}
              >
                {label}
              </Button>
            ))}
          </div>
          <Button variant="ghost" size="icon" onClick={loadContracts} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {/* Contract List */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : filteredContracts.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-16 text-center">
              <FolderOpen className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
              <p className="text-muted-foreground mb-4">
                {contracts.length === 0 ? '暂无合同，点击上方按钮上传' : '没有找到匹配的合同'}
              </p>
              {contracts.length === 0 && (
                <Button onClick={() => setUploadDialogOpen(true)} variant="outline">
                  上传第一份合同
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedContracts).map(([category, items]) => (
              <div key={category}>
                <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <Badge variant="outline">{categoryLabels[category] || category}</Badge>
                  <span className="text-sm text-muted-foreground font-normal">
                    {items.length} 份
                  </span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map((contract) => (
                    <Card key={contract.id} className="group hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0">
                            {getFileIcon(contract.file_type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium truncate" title={contract.name}>
                              {contract.name}
                            </h3>
                            {contract.description && (
                              <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                                {contract.description}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                              <span>{contract.file_name}</span>
                              <span>•</span>
                              <span>{formatFileSize(contract.file_size)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(contract)}
                            className="gap-1"
                          >
                            <Download className="w-4 h-4" />
                            下载
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(contract.id, contract.name)}
                            className="gap-1 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Upload Dialog */}
        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>上传合同</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="file">选择文件</Label>
                <Input
                  id="file"
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setSelectedFile(file);
                      if (!formData.name) {
                        setFormData(prev => ({ ...prev, name: file.name.replace(/\.[^/.]+$/, '') }));
                      }
                    }
                  }}
                  className="mt-1"
                />
                {selectedFile && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {selectedFile.name} ({formatFileSize(selectedFile.size)})
                  </p>
                )}
              </div>
              
              <div>
                <Label htmlFor="name">合同名称 *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="输入合同名称"
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="category">分类</Label>
                <select
                  id="category"
                  value={formData.category}
                  onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {Object.entries(categoryLabels).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <Label htmlFor="description">描述（可选）</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="输入合同描述..."
                  className="mt-1"
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>
                取消
              </Button>
              <Button onClick={handleUpload} disabled={!selectedFile || !formData.name || uploading}>
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                    上传中...
                  </>
                ) : (
                  '上传'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
