'use client'
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useState, useEffect, useRef } from 'react'
import {
  Box,
  Text,
  Flex,
  Button,
  TextField,
  Card,
  Table,
  IconButton,
  Dialog,
  Spinner,
  Badge,
  Switch,
  Grid,
  Avatar,
  Separator,
  ScrollArea,
  Tooltip,
  Code, // Added Code import
} from '@radix-ui/themes'
import {
  Lock,
  Plus,
  Pencil,
  Trash2,
  ArrowLeft,
  FileBox,
  Settings,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  LayoutDashboard,
  LogOut,
  Box as BoxIcon,
  Search,
  Database,
  Activity,
  RefreshCw,
  Layers,
  Clock,
  Zap,
  Globe,
  Shield,
  Ruler,
  FileText,
  FileSpreadsheet,
  ArrowUpDown,
  Download,
  Mail,
  Eye,
  EyeOff,
} from 'lucide-react'
import { Checkbox } from '@radix-ui/themes'
import {
  verifyAdmin,
  getProducts,
  updateProductMetadata,
  uploadModel,
  uploadThumbnail,
  deleteModel,
  getSettings,
  updateSettings,
  updateProductDimensionsBatch, // Added new action
} from './actions'
import jsPDF from 'jspdf'
import { SceneLoader, Vector3, TransformNode, Engine, Scene } from '@babylonjs/core'
import '@babylonjs/loaders/glTF' // Import loaders side-effect

// Only import canvas needed components dynamically to avoid SSR issues if any
// But Babylon core is fine to import as long as we only use it in useEffect or handlers
import Link from 'next/link'
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts'
import { toast } from 'sonner'
import Cookies from 'js-cookie'

interface Product {
  id: number
  name: string
  dimensions: string
  line: string
  file: string
  size?: string // New field
  lastModified?: string // New field
}

interface ConfigSettings {
  snapTolerance?: number
  gridSize?: number
  defaultMaterial?: string
  showMeasurements?: boolean
  showShadows?: boolean
  environmentIntensity?: number
  smtpHost?: string
  smtpPort?: number
  smtpUser?: string
  smtpPass?: string
  smtpFrom?: string
  smtpFromName?: string
  [key: string]: unknown
}

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [activeView, setActiveView] = useState('dashboard') // dashboard, products, settings, activity

  const [products, setProducts] = useState<Product[]>([])
  const [configSettings, setConfigSettings] = useState<ConfigSettings>({})
  const [isDataLoading, setIsDataLoading] = useState(false)

  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)

  // Delete Safety Modal
  const [productToDelete, setProductToDelete] = useState<Product | null>(null)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')

  // New product state
  const [newName, setNewName] = useState('')
  const [newDimensions, setNewDimensions] = useState('')
  const [newId, setNewId] = useState('')
  const [newLine, setNewLine] = useState('product1')
  const [selectedModelFile, setSelectedModelFile] = useState<File | null>(null)
  const [selectedThumbFile, setSelectedThumbFile] = useState<File | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Bulk selection state
  const [selectedProducts, setSelectedProducts] = useState<Set<number>>(new Set())
  const [filterLine, setFilterLine] = useState<'all' | 'product1' | 'product2'>('all')

  // Activity log
  const [activityLog, setActivityLog] = useState<{ action: string; time: Date; details: string }[]>(
    [{ action: 'System Started', time: new Date(), details: 'Admin panel initialized' }]
  )

  // SMTP password visibility
  const [showSmtpPass, setShowSmtpPass] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false)

  // Sync Dimensions State
  const [isSyncingDimensions, setIsSyncingDimensions] = useState(false)
  const [syncProgress, setSyncProgress] = useState(0)

  // Hidden canvas ref for calculation
  const hiddenCanvasRef = useRef<HTMLCanvasElement>(null)

  // Advanced Features State
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({
    key: 'id',
    direction: 'asc',
  })
  const [advancedFilter, setAdvancedFilter] = useState<'all' | 'missing_dims'>('all')

  // Add activity helper
  const addActivity = (action: string, details: string) => {
    setActivityLog(prev => [{ action, time: new Date(), details }, ...prev].slice(0, 50))
  }

  useEffect(() => {
    // Check for existing session
    const session = Cookies.get('admin_session')
    if (session === 'true') {
      setIsAuthenticated(true)
      loadData()
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const isOk = await verifyAdmin(password)
    if (isOk) {
      setIsAuthenticated(true)
      Cookies.set('admin_session', 'true', { expires: 1 }) // 1 day expiry
      toast.success('Welcome back, Admin')
      loadData()
    } else {
      toast.error('Invalid Access Key')
    }
    setLoading(false)
  }

  const handleLogout = () => {
    Cookies.remove('admin_session')
    setIsAuthenticated(false)
    setPassword('')
    toast.info('Session ended')
  }

  const loadData = async () => {
    setIsDataLoading(true)
    const [prodResult, setResult] = await Promise.all([getProducts(), getSettings()])
    if (prodResult.success) setProducts(prodResult.products || [])
    if (setResult.success) setConfigSettings(setResult.settings)
    setIsDataLoading(false)
  }

  const handleUpdate = async () => {
    if (!editingProduct) return
    setLoading(true)
    const result = await updateProductMetadata(
      editingProduct.id,
      editingProduct.name,
      editingProduct.dimensions,
      editingProduct.line
    )

    if (selectedThumbFile) {
      await uploadThumbnail(editingProduct.id, selectedThumbFile)
    }

    if (result.success) {
      setIsEditDialogOpen(false)
      setSelectedThumbFile(null)
      toast.success('Product updated successfully')
      loadData()
    } else {
      toast.error(result.error)
    }
    setLoading(false)
  }

  const handleAdd = async () => {
    if (!newName || !newId) return
    setLoading(true)

    // Save metadata
    const metaResult = await updateProductMetadata(Number(newId), newName, newDimensions, newLine)

    // Upload files
    if (metaResult.success) {
      if (selectedModelFile) await uploadModel(Number(newId), selectedModelFile)
      if (selectedThumbFile) await uploadThumbnail(Number(newId), selectedThumbFile)

      toast.success('New Asset Registered', {
        description: `${newName} (ID: ${newId}) added to catalog.`,
      })
    } else {
      toast.error('Failed to create product')
    }

    setIsAddDialogOpen(false)
    setNewName('')
    setNewDimensions('')
    setNewId('')
    setNewLine('product1')
    setSelectedModelFile(null)
    setSelectedThumbFile(null)
    loadData()
    setLoading(false)
  }

  const handleSaveSettings = async () => {
    setLoading(true)
    const result = await updateSettings(configSettings)
    if (result.success) {
      toast.success('Configuration Deployed', {
        description: 'Global physics settings have been updated.',
      })
    } else {
      toast.error(result.error)
    }
    setLoading(false)
  }

  const handleSendTestEmail = async () => {
    if (!configSettings.smtpHost || !configSettings.smtpUser || !configSettings.smtpPass || !configSettings.smtpFrom) {
      toast.error('Fill SMTP host, user, password, and from email, then deploy configuration first.')
      return
    }

    if (!testEmail) {
      toast.error('Enter a test recipient email address')
      return
    }

    setIsSendingTestEmail(true)
    try {
      const res = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: testEmail,
          subject: 'SMTP test from NaughtOne Configurator',
          message:
            'This is a test message to confirm your SMTP configuration is using your organization credentials.',
        }),
      })

      const data = await res.json()
      if (res.ok) {
        toast.success('Test email sent', { description: `Sent to ${testEmail}` })
        addActivity('SMTP Test Email', `Test email sent to ${testEmail}`)
      } else {
        toast.error(data.error || 'Failed to send test email')
        addActivity('SMTP Test Email Failed', data.error || res.statusText)
      }
    } catch (err) {
      toast.error('Unexpected error while sending test email')
      addActivity('SMTP Test Email Failed', err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setIsSendingTestEmail(false)
    }
  }

  const handleDelete = async () => {
    if (!productToDelete) return
    if (deleteConfirmation !== 'DELETE') {
      toast.error('Please type DELETE to confirm')
      return
    }

    setLoading(true)
    const result = await deleteModel(productToDelete.id)
    if (result.success) {
      toast.success('Asset Deleted', { description: 'Files and metadata removed permanently.' })
      setProductToDelete(null)
      setDeleteConfirmation('')
      loadData()
    } else {
      toast.error(result.error)
    }
    setLoading(false)
  }

  const calculateDimensions = (parentNode: TransformNode): string => {
    // Force computation for parent and all children
    parentNode.computeWorldMatrix(true)
    parentNode.getChildMeshes().forEach(m => m.computeWorldMatrix(true))

    // Calculate bounds manually since TransformNode doesn't have getBoundingInfo like a Mesh
    const meshes = parentNode.getChildMeshes()
    if (meshes.length === 0) return ''

    let min = new Vector3(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE)
    let max = new Vector3(-Number.MAX_VALUE, -Number.MAX_VALUE, -Number.MAX_VALUE)

    meshes.forEach(mesh => {
      const boundingInfo = mesh.getBoundingInfo()
      const box = boundingInfo.boundingBox
      min = Vector3.Minimize(min, box.minimumWorld)
      max = Vector3.Maximize(max, box.maximumWorld)
    })

    const width = (max.x - min.x) * 1000 // Convert to mm (standard for furniture)
    const depth = (max.z - min.z) * 1000
    const height = (max.y - min.y) * 1000

    // User format: "w1200 d800 h450 (mm)"
    return `w${width.toFixed(0)} d${depth.toFixed(0)} h${height.toFixed(0)} (mm)`
  }

  const handleSyncDimensions = async () => {
    setIsSyncingDimensions(true)
    setSyncProgress(0)
    addActivity('Dimension Sync Started', 'Initiating batch dimension calculation.')

    if (!hiddenCanvasRef.current) {
      toast.error('Failed to initialize canvas for dimension calculation.')
      setIsSyncingDimensions(false)
      return
    }

    const engine = new Engine(hiddenCanvasRef.current, true, {
      preserveDrawingBuffer: true,
      stencil: true,
    })
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true // Ensure consistent coordinate system

    const dimensionUpdates: { id: number; dimensions: string }[] = []
    const totalProducts = products.length

    try {
      for (let i = 0; i < totalProducts; i++) {
        const product = products[i]
        setSyncProgress(Math.floor(((i + 1) / totalProducts) * 100))

        try {
          const modelsBase = process.env.NEXT_PUBLIC_MODELS_BASE || 'models-compressed'
          const productFile = product.file || ''
          const modelPath = productFile.startsWith('/')
            ? productFile
            : productFile
              ? `/${productFile}`
              : ''
          const resolvedPath = modelPath || `/${modelsBase}/Model_${product.id}.glb`

          // Encode URL to handle spaces and brackets
          const encodedPath = encodeURI(resolvedPath).replace(/\[/g, '%5B').replace(/\]/g, '%5D')

          const result = await SceneLoader.LoadAssetContainerAsync(encodedPath, '', scene)
          const meshes = result.meshes.filter(m => m.name !== '__root__')

          if (meshes.length > 0) {
            // Create a parent TransformNode to group all meshes for accurate bounding box calculation
            const parentNode = new TransformNode('parent', scene)
            meshes.forEach(mesh => {
              mesh.setParent(parentNode)
            })
            const dimensions = calculateDimensions(parentNode)
            dimensionUpdates.push({ id: product.id, dimensions })
            parentNode.dispose() // Clean up the parent node
          } else {
            console.warn(`No meshes found for product ID: ${product.id}`)
          }
          result.dispose() // Dispose of the asset container
        } catch (error) {
          console.error(`Failed to load or process model for product ID: ${product.id}`, error)
          addActivity(
            'Dimension Sync Error',
            `Failed to process model for ID: ${product.id}. Error: ${error instanceof Error ? error.message : String(error)}`
          )
        }
      }

      if (dimensionUpdates.length > 0) {
        // Convert to Record<string, string>
        const updatesRecord: Record<string, string> = {}
        dimensionUpdates.forEach(u => {
          updatesRecord[u.id.toString()] = u.dimensions
        })

        const updateResult = await updateProductDimensionsBatch(updatesRecord)
        if (updateResult.success) {
          toast.success('Dimensions Synced', {
            description: `${dimensionUpdates.length} products updated.`,
          })
          addActivity(
            'Dimension Sync Complete',
            `${dimensionUpdates.length} product dimensions updated successfully.`
          )
          loadData() // Reload data to reflect changes
        } else {
          toast.error('Failed to save dimension updates to database.')
          addActivity(
            'Dimension Sync Error',
            `Failed to save updates to database. Error: ${updateResult.error}`
          )
        }
      } else {
        toast.info('No dimensions were updated.')
        addActivity('Dimension Sync Complete', 'No dimensions were updated.')
      }
    } catch (error) {
      toast.error('An unexpected error occurred during dimension sync.')
      addActivity(
        'Dimension Sync Error',
        `Unexpected error: ${error instanceof Error ? error.message : String(error)}`
      )
    } finally {
      scene.dispose()
      engine.dispose()
      setIsSyncingDimensions(false)
      setSyncProgress(0)
    }
  }

  // Export Functions
  const handleExportCSV = () => {
    const headers = ['ID', 'Name', 'Line', 'Dimensions', 'File Size', 'Last Modified']
    const rows = filteredProducts.map(p => [
      p.id,
      `"${p.name}"`, // Quote name to handle commas
      p.line,
      `"${p.dimensions}"`,
      p.size,
      p.lastModified,
    ])

    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n')

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `products_export_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    addActivity('Export', 'Exported products to CSV')
  }

  const handleExportTXT = () => {
    const content = filteredProducts
      .map(
        p =>
          `ID: ${p.id}\nName: ${p.name}\nLine: ${p.line}\nDimensions: ${p.dimensions}\nSize: ${p.size}\nModified: ${p.lastModified}\n-------------------`
      )
      .join('\n')

    const element = document.createElement('a')
    const file = new Blob([content], { type: 'text/plain' })
    element.href = URL.createObjectURL(file)
    element.download = `products_export_${new Date().toISOString().slice(0, 10)}.txt`
    document.body.appendChild(element)
    element.click()
    document.body.removeChild(element)
    addActivity('Export', 'Exported products to TXT')
  }

  const handleExportPDF = () => {
    const doc = new jsPDF()

    doc.setFontSize(18)
    doc.text('Product Catalog Export', 14, 22)
    doc.setFontSize(11)
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 30)
    doc.text(`Total Items: ${filteredProducts.length}`, 14, 36)

    // Headers
    let y = 50
    doc.setFontSize(10)
    doc.text('ID', 10, y)
    doc.text('Name', 30, y)
    doc.text('Line', 70, y)
    doc.text('Dimensions', 100, y)
    doc.text('Size', 160, y)

    doc.line(10, y + 2, 200, y + 2)
    y += 10

    filteredProducts.forEach(p => {
      if (y > 280) {
        doc.addPage()
        y = 20
      }

      doc.text(p.id.toString(), 10, y)
      doc.text(p.name.substring(0, 20), 30, y)
      doc.text(p.line, 70, y)
      doc.text(p.dimensions || '-', 100, y)
      doc.text(p.size || '-', 160, y)

      y += 8
    })

    doc.save('products_export.pdf')
    addActivity('Export', 'Exported products to PDF')
  }

  // Filter & Sort Logic
  const filteredProductsRaw = products.filter(
    p =>
      (filterLine === 'all' || p.line === filterLine) &&
      (p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.id.toString().includes(searchQuery)) &&
      (advancedFilter === 'all' ||
        (advancedFilter === 'missing_dims' && (!p.dimensions || p.dimensions.trim() === '')))
  )

  const sortedProducts = [...filteredProductsRaw].sort((a, b) => {
    let valA: any = a[sortConfig.key as keyof Product]
    let valB: any = b[sortConfig.key as keyof Product]

    if (sortConfig.key === 'id') {
      // Numeric sort for ID
      return sortConfig.direction === 'asc' ? a.id - b.id : b.id - a.id
    }

    if (typeof valA === 'string') valA = valA.toLowerCase()
    if (typeof valB === 'string') valB = valB.toLowerCase()

    if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1
    if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1
    return 0
  })

  // Pagination Logic
  const totalPages = Math.ceil(sortedProducts.length / itemsPerPage)
  // Ensure current page is valid
  if (currentPage > totalPages && totalPages > 0) {
    setCurrentPage(totalPages)
  }

  const paginatedProducts = sortedProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  // Use paginated products for display, but keep filteredProducts for export reference if needed (though export usually exports ALL filtered results, not just current page)
  const filteredProducts = sortedProducts // For export functions to work on full set
  const displayProducts = paginatedProducts // For UI rendering

  // Helper functions for table actions
  const handleEditClick = (product: Product) => {
    setEditingProduct(product)
    setIsEditDialogOpen(true)
  }

  const handleDeleteClick = (product: Product) => {
    setProductToDelete(product)
    setDeleteConfirmation('')
  }

  // Stats calculation
  const totalModels = products.length
  const standardCount = products.filter(p => p.line === 'product1').length
  const prototypeCount = products.filter(p => p.line === 'product2').length

  // Calculate real total storage from size string
  const totalSizeMB = products.reduce((acc, p) => acc + parseFloat(p.size || '0'), 0).toFixed(1)

  // Chart Data
  const chartData = [
    { name: 'Standard Line', value: standardCount, color: '#3b82f6' },
    { name: 'Prototype Line', value: prototypeCount, color: '#a855f7' },
  ]

  if (!isAuthenticated) {
    return (
      <Box
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'radial-gradient(circle at top right, #e2e8f0, #f8fafc)',
        }}
      >
        <Card
          style={{
            width: '100%',
            maxWidth: '420px',
            padding: '48px',
            borderRadius: '32px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.15)',
            backdropFilter: 'blur(20px)',
            backgroundColor: 'rgba(255,255,255,0.85)',
            border: '1px solid rgba(255,255,255,0.5)',
          }}
        >
          <Flex direction="column" align="center" gap="6">
            <Box
              style={{
                background: 'linear-gradient(135deg, #0f172a, #334155)',
                padding: '20px',
                borderRadius: '24px',
                boxShadow: '0 10px 25px -5px rgba(0,0,0, 0.3)',
              }}
            >
              <BoxIcon size={40} color="white" />
            </Box>
            <Flex direction="column" align="center" gap="2">
              <Text size="8" weight="bold" style={{ letterSpacing: '-0.03em', color: '#1e293b' }}>
                NaughtOne
              </Text>
              <Text size="3" color="gray" weight="medium">
                Admin Control Center
              </Text>
            </Flex>

            <form onSubmit={handleLogin} style={{ width: '100%', marginTop: '16px' }}>
              <Flex direction="column" gap="4">
                <Box style={{ position: 'relative' }}>
                  <TextField.Root
                    type="password"
                    placeholder="Enter Access Key"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    style={{
                      height: '56px',
                      borderRadius: '16px',
                      fontSize: '16px',
                      paddingLeft: '48px',
                      backgroundColor: '#f1f5f9',
                      border: 'none',
                    }}
                  />
                  <Box
                    style={{
                      position: 'absolute',
                      left: '16px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#64748b',
                    }}
                  >
                    <Lock size={20} />
                  </Box>
                </Box>

                <Button
                  size="4"
                  style={{
                    width: '100%',
                    height: '56px',
                    borderRadius: '16px',
                    cursor: 'pointer',
                    backgroundColor: '#0f172a',
                    fontSize: '16px',
                    fontWeight: 600,
                  }}
                  disabled={loading}
                >
                  {loading ? <Spinner /> : 'Authenticate System'}
                </Button>
              </Flex>
            </form>
            <Link href="/" style={{ textDecoration: 'none' }}>
              <Text
                size="2"
                color="gray"
                style={{
                  textAlign: 'center',
                  display: 'block',
                  padding: '8px',
                  cursor: 'pointer',
                  opacity: 0.7,
                }}
              >
                ← Return to Configurator
              </Text>
            </Link>
          </Flex>
        </Card>
      </Box>
    )
  }

  return (
    <Flex style={{ height: '100vh', backgroundColor: '#F8FAFC' }}>
      {/* Hidden canvas for Babylon.js dimension calculation */}
      <canvas ref={hiddenCanvasRef} style={{ display: 'none' }} />

      {/* Sidebar */}
      <Box
        style={{
          width: '280px',
          backgroundColor: '#fff',
          borderRight: '1px solid #E2E8F0',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 20,
        }}
      >
        <Box p="6">
          <Flex align="center" gap="3" mb="8">
            <Box
              style={{
                width: 40,
                height: 40,
                background: '#0F172A',
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BoxIcon color="white" size={22} />
            </Box>
            <Box>
              <Text weight="bold" size="4" style={{ letterSpacing: '-0.02em' }}>
                NaughtOne
              </Text>
              <Badge color="gray" variant="surface" radius="full">
                v2.0 Admin
              </Badge>
            </Box>
          </Flex>

          <Flex direction="column" gap="2">
            <NavButton
              active={activeView === 'dashboard'}
              icon={<LayoutDashboard size={20} />}
              label="Overview"
              onClick={() => setActiveView('dashboard')}
            />
            <NavButton
              active={activeView === 'products'}
              icon={<FileBox size={20} />}
              label="Products Catalog"
              onClick={() => setActiveView('products')}
            />
            <NavButton
              active={activeView === 'activity'}
              icon={<Activity size={20} />}
              label="Activity Log"
              onClick={() => setActiveView('activity')}
            />
            <NavButton
              active={activeView === 'settings'}
              icon={<Settings size={20} />}
              label="Global Settings"
              onClick={() => setActiveView('settings')}
            />
          </Flex>
        </Box>

        <Box
          style={{ marginTop: 'auto', borderTop: '1px solid #E2E8F0', backgroundColor: '#FAFAFA' }}
          p="5"
        >
          <Flex align="center" justify="between">
            <Flex align="center" gap="3">
              <Avatar size="3" fallback="AD" radius="full" color="gray" variant="solid" />
              <Box>
                <Text size="2" weight="bold">
                  Admin User
                </Text>
                <Text size="1" color="green">
                  ● Online
                </Text>
              </Box>
            </Flex>
            <Tooltip content="Logout">
              <IconButton
                variant="ghost"
                color="gray"
                onClick={handleLogout}
                style={{ cursor: 'pointer' }}
              >
                <LogOut size={18} />
              </IconButton>
            </Tooltip>
          </Flex>
        </Box>
      </Box>

      {/* Main Content Area */}
      <Flex direction="column" style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
        {/* Helper Header for Mobile/Context */}
        <Box
          style={{
            borderBottom: '1px solid #E2E8F0',
            backgroundColor: 'rgba(255,255,255,0.8)',
            backdropFilter: 'blur(10px)',
            padding: '20px 32px',
            position: 'sticky',
            top: 0,
            zIndex: 10,
          }}
        >
          <Flex justify="between" align="center">
            <Box>
              <Text size="6" weight="bold" style={{ letterSpacing: '-0.02em', color: '#0F172A' }}>
                {activeView === 'dashboard' && 'System Overview'}
                {activeView === 'products' && 'Product Catalog'}
                {activeView === 'activity' && 'Activity Log'}
                {activeView === 'settings' && 'Global Configuration'}
              </Text>
              <Text size="2" color="gray" mt="1">
                {activeView === 'dashboard' && 'Welcome back. Here is what is happening today.'}
                {activeView === 'products' && 'Manage your entire furniture library.'}
                {activeView === 'activity' && 'Track all system events and changes.'}
                {activeView === 'settings' && 'Fine-tune the configurator experience.'}
              </Text>
            </Box>
            <Link href="/" style={{ textDecoration: 'none' }}>
              <Button
                variant="surface"
                color="gray"
                highContrast
                style={{ borderRadius: '10px', height: '40px', cursor: 'pointer' }}
              >
                <ArrowLeft size={16} /> Open Configurator
              </Button>
            </Link>
          </Flex>
        </Box>

        <ScrollArea>
          <Box p="8" style={{ maxWidth: '1400px', margin: '0 auto', width: '100%' }}>
            {/* DASHBOARD VIEW */}
            {activeView === 'dashboard' && (
              <Flex direction="column" gap="6">
                <Grid columns="4" gap="6">
                  <StatCard
                    label="Total Models"
                    value={totalModels.toString()}
                    icon={<BoxIcon />}
                    trend="+2 new"
                  />
                  <StatCard
                    label="Standard Line"
                    value={standardCount.toString()}
                    icon={<CheckCircle2 />}
                    color="blue"
                  />
                  <StatCard
                    label="Prototype Line"
                    value={prototypeCount.toString()}
                    icon={<AlertCircle />}
                    color="purple"
                  />
                  <StatCard
                    label="Storage Impact"
                    value={`${totalSizeMB} MB`}
                    icon={<Database />}
                    color="gray"
                  />
                </Grid>

                <Grid columns="3" gap="6" style={{ marginTop: '16px' }}>
                  {/* Distribution Chart */}
                  <Card
                    style={{
                      padding: '32px',
                      borderRadius: '24px',
                      gridColumn: 'span 2',
                      boxShadow: '0 4px 20px -5px rgba(0,0,0,0.05)',
                    }}
                  >
                    <Flex justify="between" align="center" mb="4">
                      <Text size="4" weight="bold" as="div">
                        Catalog Distribution
                      </Text>
                      <Badge color="gray" variant="soft" highContrast>
                        Real-time Data
                      </Badge>
                    </Flex>
                    <Box style={{ height: '350px', width: '100%' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={80}
                            outerRadius={120}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <RechartsTooltip
                            contentStyle={{
                              borderRadius: '12px',
                              border: 'none',
                              boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
                            }}
                          />
                          <Legend verticalAlign="bottom" height={36} iconType="circle" />
                        </PieChart>
                      </ResponsiveContainer>
                    </Box>
                  </Card>

                  {/* Quick Actions & Status */}
                  <Flex direction="column" gap="6">
                    <Card
                      style={{
                        padding: '32px',
                        borderRadius: '24px',
                        boxShadow: '0 4px 20px -5px rgba(0,0,0,0.05)',
                      }}
                    >
                      <Text size="3" weight="bold" mb="5" as="div">
                        Quick Actions
                      </Text>
                      <Flex direction="column" gap="4">
                        <Button
                          size="4"
                          onClick={() => {
                            setActiveView('products')
                            setIsAddDialogOpen(true)
                          }}
                          style={{ width: '100%', cursor: 'pointer', borderRadius: '12px' }}
                        >
                          <Plus size={18} /> Add New Product
                        </Button>
                        <Button
                          size="4"
                          variant="soft"
                          onClick={() => setActiveView('settings')}
                          style={{ width: '100%', cursor: 'pointer', borderRadius: '12px' }}
                        >
                          <Settings size={18} /> Adjust Tolerances
                        </Button>
                      </Flex>
                    </Card>

                    <Card
                      style={{
                        padding: '32px',
                        borderRadius: '24px',
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        color: 'white',
                      }}
                    >
                      <Flex justify="between" align="start">
                        <Box>
                          <Text size="3" weight="bold" as="div">
                            System Healthy
                          </Text>
                          <Text size="2" style={{ opacity: 0.9 }}>
                            All systems operational.
                          </Text>
                        </Box>
                        <Box
                          style={{
                            backgroundColor: 'rgba(255,255,255,0.2)',
                            borderRadius: '50%',
                            padding: '8px',
                          }}
                        >
                          <CheckCircle2 color="white" />
                        </Box>
                      </Flex>

                      <Box
                        mt="6"
                        style={{
                          backgroundColor: 'rgba(0,0,0,0.1)',
                          padding: '12px',
                          borderRadius: '12px',
                        }}
                      >
                        <Flex justify="between" align="center">
                          <Text size="1" weight="medium">
                            Last Sync
                          </Text>
                          <Text size="1" weight="bold">
                            {new Date().toLocaleTimeString()}
                          </Text>
                        </Flex>
                      </Box>
                    </Card>
                  </Flex>
                </Grid>
              </Flex>
            )}

            {/* PRODUCTS VIEW */}
            {activeView === 'products' && (
              <Flex direction="column" gap="4">
                <Flex justify="between" align="center" mb="2" wrap="wrap" gap="3">
                  <Flex gap="3" align="center">
                    <TextField.Root
                      placeholder="Search by name or ID..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      style={{ width: '280px', height: '44px' }}
                    >
                      <TextField.Slot>
                        <Search size={18} />
                      </TextField.Slot>
                    </TextField.Root>

                    {/* Filter Buttons */}
                    <Flex gap="2">
                      <Button
                        variant={filterLine === 'all' ? 'solid' : 'soft'}
                        color="gray"
                        size="2"
                        onClick={() => setFilterLine('all')}
                        style={{ cursor: 'pointer' }}
                      >
                        All ({products.length})
                      </Button>
                      <Button
                        variant={filterLine === 'product1' ? 'solid' : 'soft'}
                        color="blue"
                        size="2"
                        onClick={() => setFilterLine('product1')}
                        style={{ cursor: 'pointer' }}
                      >
                        Standard ({products.filter(p => p.line === 'product1').length})
                      </Button>
                      <Button
                        variant={filterLine === 'product2' ? 'solid' : 'soft'}
                        color="purple"
                        size="2"
                        onClick={() => setFilterLine('product2')}
                        style={{ cursor: 'pointer' }}
                      >
                        Prototype ({products.filter(p => p.line === 'product2').length})
                      </Button>
                    </Flex>
                  </Flex>

                  <Flex gap="2">
                    <Button
                      variant="soft"
                      color="orange"
                      size="3"
                      disabled={isSyncingDimensions || loading}
                      onClick={handleSyncDimensions}
                      style={{ cursor: 'pointer', borderRadius: '10px' }}
                    >
                      {isSyncingDimensions ? (
                        <Flex align="center" gap="2">
                          <Spinner /> {syncProgress}%
                        </Flex>
                      ) : (
                        <Flex align="center" gap="2">
                          <Ruler size={16} /> Sync Dims
                        </Flex>
                      )}
                    </Button>
                    <Button
                      variant="soft"
                      color="gray"
                      size="3"
                      onClick={() => {
                        setLoading(true)
                        loadData()
                        addActivity('Data Refreshed', 'Product catalog reloaded')
                      }}
                      style={{ cursor: 'pointer', borderRadius: '10px' }}
                    >
                      {loading ? <Spinner /> : <RefreshCw size={16} />} Refresh
                    </Button>
                    <Button
                      size="3"
                      onClick={() => {
                        setIsAddDialogOpen(true)
                        addActivity('Add Product Dialog', 'Opened new product creation form')
                      }}
                      style={{
                        borderRadius: '10px',
                        cursor: 'pointer',
                        paddingLeft: '20px',
                        paddingRight: '20px',
                      }}
                    >
                      <Plus size={18} /> Create New
                    </Button>
                  </Flex>
                </Flex>

                {/* Advanced Controls Bar */}
                <Flex
                  justify="between"
                  align="center"
                  mb="2"
                  wrap="wrap"
                  gap="3"
                  style={{
                    background: 'white',
                    padding: '12px',
                    borderRadius: '12px',
                    border: '1px solid #eee',
                  }}
                >
                  <Flex gap="3" align="center">
                    <Text size="2" color="gray">
                      Sort by:
                    </Text>
                    <select
                      style={{ padding: '6px', borderRadius: '6px', border: '1px solid #ddd' }}
                      value={sortConfig.key}
                      onChange={e => setSortConfig({ ...sortConfig, key: e.target.value })}
                    >
                      <option value="id">ID</option>
                      <option value="name">Name</option>
                      <option value="lastModified">Date Modified</option>
                      <option value="size">Size</option>
                    </select>
                    <Button
                      variant="ghost"
                      color="gray"
                      onClick={() =>
                        setSortConfig({
                          ...sortConfig,
                          direction: sortConfig.direction === 'asc' ? 'desc' : 'asc',
                        })
                      }
                    >
                      <ArrowUpDown size={16} /> {sortConfig.direction.toUpperCase()}
                    </Button>

                    <Text size="2" color="gray" ml="2">
                      Show:
                    </Text>
                    <select
                      style={{ padding: '6px', borderRadius: '6px', border: '1px solid #ddd' }}
                      value={itemsPerPage}
                      onChange={e => {
                        setItemsPerPage(Number(e.target.value))
                        setCurrentPage(1)
                      }}
                    >
                      <option value="10">10</option>
                      <option value="25">25</option>
                      <option value="50">50</option>
                      <option value="100">100</option>
                    </select>

                    <Text size="2" color="gray" ml="2">
                      Status:
                    </Text>
                    <select
                      style={{ padding: '6px', borderRadius: '6px', border: '1px solid #ddd' }}
                      value={advancedFilter}
                      onChange={e => setAdvancedFilter(e.target.value as any)}
                    >
                      <option value="all">All Items</option>
                      <option value="missing_dims">Missing Dimensions</option>
                    </select>
                  </Flex>

                  <Flex gap="2">
                    <Button
                      variant="outline"
                      color="gray"
                      onClick={handleExportCSV}
                      title="Export CSV"
                    >
                      <FileSpreadsheet size={16} /> CSV
                    </Button>
                    <Button
                      variant="outline"
                      color="gray"
                      onClick={handleExportPDF}
                      title="Export PDF"
                    >
                      <Download size={16} /> PDF
                    </Button>
                    <Button
                      variant="outline"
                      color="gray"
                      onClick={handleExportTXT}
                      title="Export TXT"
                    >
                      <FileText size={16} /> TXT
                    </Button>
                  </Flex>
                </Flex>

                <Card
                  style={{
                    padding: '0',
                    borderRadius: '24px',
                    overflow: 'hidden',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 20px -5px rgba(0, 0, 0, 0.05)',
                  }}
                >
                  {loading || isDataLoading ? (
                    <Flex align="center" justify="center" p="9" style={{ height: '400px' }}>
                      <Spinner size="3" />
                    </Flex>
                  ) : (
                    <Box>
                      <Table.Root variant="surface">
                        <Table.Header>
                          <Table.Row style={{ backgroundColor: '#F8FAFC', height: '48px' }}>
                            <Table.ColumnHeaderCell width="40px">
                              <Checkbox />
                            </Table.ColumnHeaderCell>
                            <Table.ColumnHeaderCell width="80px">Image</Table.ColumnHeaderCell>
                            <Table.ColumnHeaderCell>ID</Table.ColumnHeaderCell>
                            <Table.ColumnHeaderCell>Name</Table.ColumnHeaderCell>
                            <Table.ColumnHeaderCell>Dimensions</Table.ColumnHeaderCell>
                            <Table.ColumnHeaderCell>Size</Table.ColumnHeaderCell>
                            <Table.ColumnHeaderCell>Last Modified</Table.ColumnHeaderCell>
                            <Table.ColumnHeaderCell>Actions</Table.ColumnHeaderCell>
                          </Table.Row>
                        </Table.Header>

                        <Table.Body>
                          {displayProducts.map(product => (
                            <Table.Row
                              key={product.id}
                              style={{ verticalAlign: 'middle', height: '72px' }}
                            >
                              <Table.Cell>
                                <Checkbox
                                  checked={selectedProducts.has(product.id)}
                                  onCheckedChange={checked => {
                                    const newSelected = new Set(selectedProducts)
                                    if (checked) newSelected.add(product.id)
                                    else newSelected.delete(product.id)
                                    setSelectedProducts(newSelected)
                                  }}
                                />
                              </Table.Cell>
                              <Table.Cell>
                                <Box
                                  style={{
                                    width: '56px',
                                    height: '56px',
                                    background: '#fff',
                                    borderRadius: '12px',
                                    overflow: 'hidden',
                                    border: '1px solid #E2E8F0',
                                    padding: '4px',
                                  }}
                                >
                                  <img
                                    src={
                                      product.line === 'product2' && product.id > 100
                                        ? `/thumbnails/Second Models/Model_${(product.id - 100).toString().padStart(2, '0')}.png`
                                        : `/thumbnails/MODEL_${product.id}.png`
                                    }
                                    onError={e =>
                                      (e.currentTarget.src =
                                        'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0iI2YwZjBmMCIvPjwvc3ZnPg==')
                                    }
                                    style={{
                                      width: '100%',
                                      height: '100%',
                                      objectFit: 'contain',
                                    }}
                                  />
                                </Box>
                              </Table.Cell>
                              <Table.Cell>
                                <Badge color={product.line === 'product2' ? 'purple' : 'blue'}>
                                  {product.id}
                                </Badge>
                              </Table.Cell>
                              <Table.Cell>
                                <Text weight="bold">{product.name}</Text>
                              </Table.Cell>
                              <Table.Cell>
                                {product.dimensions ? (
                                  <Code color="gray">{product.dimensions}</Code>
                                ) : (
                                  <Badge color="orange">Missing</Badge>
                                )}
                              </Table.Cell>
                              <Table.Cell>
                                <Text size="2" color="gray">
                                  {product.size}
                                </Text>
                              </Table.Cell>
                              <Table.Cell>
                                <Text size="2" color="gray">
                                  {product.lastModified
                                    ? new Date(product.lastModified).toLocaleDateString()
                                    : '-'}
                                </Text>
                              </Table.Cell>
                              <Table.Cell>
                                <Flex gap="2">
                                  <IconButton
                                    variant="soft"
                                    color="blue"
                                    onClick={() => handleEditClick(product)}
                                    style={{ cursor: 'pointer' }}
                                  >
                                    <Pencil size={16} />
                                  </IconButton>
                                  <IconButton
                                    variant="soft"
                                    color="red"
                                    onClick={() => handleDeleteClick(product)}
                                    style={{ cursor: 'pointer' }}
                                  >
                                    <Trash2 size={16} />
                                  </IconButton>
                                </Flex>
                              </Table.Cell>
                            </Table.Row>
                          ))}
                        </Table.Body>
                      </Table.Root>
                    </Box>
                  )}
                </Card>
              </Flex>
            )}

            {/* SETTINGS VIEW */}
            {activeView === 'settings' && (
              <Box style={{ maxWidth: '800px', margin: '0 auto' }}>
                <Card
                  style={{
                    padding: '48px',
                    borderRadius: '32px',
                    boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.05)',
                  }}
                >
                  <Flex align="center" gap="4" mb="8">
                    <Box p="3" style={{ background: '#F1F5F9', borderRadius: '16px' }}>
                      <Settings size={32} color="#475569" />
                    </Box>
                    <Box>
                      <Text size="5" weight="bold" as="div">
                        Configuration Engine
                      </Text>
                      <Text size="2" color="gray">
                        Modify global simulation parameters
                      </Text>
                    </Box>
                  </Flex>

                  <Separator my="6" size="4" />

                  <Grid columns="2" gap="8">
                    <Box>
                      <Text
                        size="2"
                        weight="bold"
                        mb="4"
                        color="gray"
                        style={{ letterSpacing: '1px' }}
                      >
                        PHYSICS ENGINE
                      </Text>
                      <Flex direction="column" gap="5">
                        <label>
                          <Text as="div" size="2" mb="2" weight="medium">
                            Snap Tolerance (cm)
                          </Text>
                          <TextField.Root
                            type="number"
                            size="3"
                            value={configSettings.snapTolerance || ''}
                            onChange={e =>
                              setConfigSettings({
                                ...configSettings,
                                snapTolerance: parseFloat(e.target.value),
                              })
                            }
                          />
                          <Text size="1" color="gray" mt="2">
                            Distance at which modules connect automatically.
                          </Text>
                        </label>
                        <label>
                          <Text as="div" size="2" mb="2" weight="medium">
                            Grid Size (m)
                          </Text>
                          <TextField.Root
                            type="number"
                            size="3"
                            step="0.1"
                            value={configSettings.gridSize || ''}
                            onChange={e =>
                              setConfigSettings({
                                ...configSettings,
                                gridSize: parseFloat(e.target.value),
                              })
                            }
                          />
                        </label>
                      </Flex>
                    </Box>

                    <Box>
                      <Text
                        size="2"
                        weight="bold"
                        mb="4"
                        color="gray"
                        style={{ letterSpacing: '1px' }}
                      >
                        VISUAL ENVIRONMENT
                      </Text>
                      <Flex direction="column" gap="5">
                        <label>
                          <Text as="div" size="2" mb="2" weight="medium">
                            Lighting Intensity
                          </Text>
                          <TextField.Root
                            type="number"
                            size="3"
                            step="0.1"
                            value={configSettings.environmentIntensity || ''}
                            onChange={e =>
                              setConfigSettings({
                                ...configSettings,
                                environmentIntensity: parseFloat(e.target.value),
                              })
                            }
                          />
                        </label>

                        <Card
                          variant="ghost"
                          style={{
                            padding: '20px',
                            border: '1px solid #E2E8F0',
                            borderRadius: '16px',
                          }}
                        >
                          <Flex justify="between" align="center" mb="4">
                            <Text size="2" weight="medium">
                              Show Measurements
                            </Text>
                            <Switch
                              size="3"
                              checked={configSettings.showMeasurements}
                              onCheckedChange={val =>
                                setConfigSettings({ ...configSettings, showMeasurements: val })
                              }
                            />
                          </Flex>
                          <Flex justify="between" align="center">
                            <Text size="2" weight="medium">
                              Enable Shadows
                            </Text>
                            <Switch
                              size="3"
                              checked={configSettings.showShadows}
                              onCheckedChange={val =>
                                setConfigSettings({ ...configSettings, showShadows: val })
                              }
                            />
                          </Flex>
                        </Card>
                      </Flex>
                    </Box>
                  </Grid>

                  <Separator my="6" size="4" />

                  {/* EMAIL / SMTP SETTINGS */}
                  <Flex align="center" gap="3" mb="6">
                    <Box p="2" style={{ background: '#EFF6FF', borderRadius: '12px' }}>
                      <Mail size={24} color="#3B82F6" />
                    </Box>
                    <Box>
                      <Text size="4" weight="bold" as="div">
                        Email Configuration
                      </Text>
                      <Text size="2" color="gray">
                        Configure the SMTP server used to send configuration emails
                      </Text>
                      <Text size="1" color="gray" mt="1">
                        Use your organization SMTP credentials; save changes, then send a test email below.
                      </Text>
                    </Box>
                  </Flex>

                  <Grid columns="2" gap="6">
                    <label>
                      <Text as="div" size="2" mb="2" weight="medium">
                        SMTP Host
                      </Text>
                      <TextField.Root
                        size="3"
                        placeholder="smtp.gmail.com"
                        value={(configSettings.smtpHost as string) || ''}
                        onChange={e =>
                          setConfigSettings({ ...configSettings, smtpHost: e.target.value })
                        }
                      />
                      <Text size="1" color="gray" mt="1">
                        e.g. smtp.gmail.com, smtp.outlook.com
                      </Text>
                    </label>
                    <label>
                      <Text as="div" size="2" mb="2" weight="medium">
                        SMTP Port
                      </Text>
                      <TextField.Root
                        type="number"
                        size="3"
                        placeholder="587"
                        value={(configSettings.smtpPort as number) || ''}
                        onChange={e =>
                          setConfigSettings({
                            ...configSettings,
                            smtpPort: parseInt(e.target.value) || 587,
                          })
                        }
                      />
                    </label>
                    <label>
                      <Text as="div" size="2" mb="2" weight="medium">
                        SMTP Username
                      </Text>
                      <TextField.Root
                        size="3"
                        placeholder="your-email@company.com"
                        value={(configSettings.smtpUser as string) || ''}
                        onChange={e =>
                          setConfigSettings({ ...configSettings, smtpUser: e.target.value })
                        }
                      />
                      <Text size="1" color="gray" mt="1">
                        Usually your email address
                      </Text>
                    </label>
                    <label>
                      <Text as="div" size="2" mb="2" weight="medium">
                        SMTP Password
                      </Text>
                      <Flex gap="2" align="center">
                        <Box style={{ flex: 1 }}>
                          <TextField.Root
                            type={showSmtpPass ? 'text' : 'password'}
                            size="3"
                            placeholder="App password or SMTP password"
                            value={(configSettings.smtpPass as string) || ''}
                            onChange={e =>
                              setConfigSettings({ ...configSettings, smtpPass: e.target.value })
                            }
                          />
                        </Box>
                        <IconButton
                          size="3"
                          variant="ghost"
                          onClick={() => setShowSmtpPass(!showSmtpPass)}
                          style={{ cursor: 'pointer' }}
                        >
                          {showSmtpPass ? <EyeOff size={16} /> : <Eye size={16} />}
                        </IconButton>
                      </Flex>
                      <Text size="1" color="gray" mt="1">
                        For Gmail, use an App Password
                      </Text>
                    </label>
                    <label>
                      <Text as="div" size="2" mb="2" weight="medium">
                        From Email Address
                      </Text>
                      <TextField.Root
                        size="3"
                        placeholder="noreply@company.com"
                        value={(configSettings.smtpFrom as string) || ''}
                        onChange={e =>
                          setConfigSettings({ ...configSettings, smtpFrom: e.target.value })
                        }
                      />
                      <Text size="1" color="gray" mt="1">
                        The sender address shown to recipients
                      </Text>
                    </label>
                    <label>
                      <Text as="div" size="2" mb="2" weight="medium">
                        From Name
                      </Text>
                      <TextField.Root
                        size="3"
                        placeholder="Naughtone Configurator"
                        value={(configSettings.smtpFromName as string) || ''}
                        onChange={e =>
                          setConfigSettings({ ...configSettings, smtpFromName: e.target.value })
                        }
                      />
                      <Text size="1" color="gray" mt="1">
                        Display name shown alongside the email address
                      </Text>
                    </label>
                  </Grid>

                  <Card
                    variant="ghost"
                    style={{
                      marginTop: '16px',
                      padding: '16px',
                      border: '1px solid #E2E8F0',
                      borderRadius: '16px',
                      backgroundColor: '#F8FAFC',
                    }}
                  >
                    <Flex justify="between" align="center" gap="4" wrap="wrap">
                      <Box>
                        <Text size="2" weight="medium">
                          Send a test email
                        </Text>
                        <Text size="1" color="gray">
                          Confirms the credentials above are active; we use the configured SMTP sender.
                        </Text>
                      </Box>
                      <Flex gap="2" align="center" style={{ minWidth: '360px' }}>
                        <TextField.Root
                          size="3"
                          placeholder="recipient@yourcompany.com"
                          value={testEmail}
                          onChange={e => setTestEmail(e.target.value)}
                          style={{ flex: 1 }}
                        />
                        <Button
                          size="3"
                          onClick={handleSendTestEmail}
                          disabled={isSendingTestEmail || loading}
                          style={{ cursor: 'pointer' }}
                        >
                          {isSendingTestEmail ? <Spinner /> : 'Send Test'}
                        </Button>
                      </Flex>
                    </Flex>
                  </Card>

                  <Box
                    mt="8"
                    pt="6"
                    style={{
                      borderTop: '1px solid #E2E8F0',
                      display: 'flex',
                      justifyContent: 'flex-end',
                    }}
                  >
                    <Button
                      size="4"
                      onClick={handleSaveSettings}
                      disabled={loading}
                      style={{
                        paddingLeft: 32,
                        paddingRight: 32,
                        cursor: 'pointer',
                        borderRadius: '12px',
                      }}
                    >
                      {loading ? <Spinner /> : 'Deploy Configuration'}
                    </Button>
                  </Box>
                </Card>
              </Box>
            )}

            {/* ACTIVITY LOG VIEW */}
            {activeView === 'activity' && (
              <Box style={{ maxWidth: '900px', margin: '0 auto' }}>
                <Card
                  style={{
                    padding: '32px',
                    borderRadius: '24px',
                    boxShadow: '0 4px 20px -5px rgba(0,0,0,0.05)',
                  }}
                >
                  <Flex justify="between" align="center" mb="6">
                    <Flex align="center" gap="3">
                      <Box p="3" style={{ background: '#F1F5F9', borderRadius: '12px' }}>
                        <Activity size={24} color="#475569" />
                      </Box>
                      <Box>
                        <Text size="4" weight="bold" as="div">
                          Recent Activity
                        </Text>
                        <Text size="2" color="gray">
                          Last 50 events tracked
                        </Text>
                      </Box>
                    </Flex>
                    <Button
                      variant="soft"
                      color="gray"
                      onClick={() =>
                        addActivity('Manual Refresh', 'Activity log refreshed by admin')
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      <RefreshCw size={16} /> Refresh
                    </Button>
                  </Flex>

                  <Separator my="4" size="4" />

                  <ScrollArea style={{ height: '500px' }}>
                    <Flex direction="column" gap="3">
                      {activityLog.length === 0 ? (
                        <Flex align="center" justify="center" p="8">
                          <Text color="gray">No activity recorded yet</Text>
                        </Flex>
                      ) : (
                        activityLog.map((item, index) => (
                          <Box
                            key={index}
                            style={{
                              padding: '16px',
                              background: index === 0 ? '#F0FDF4' : '#FAFAFA',
                              borderRadius: '12px',
                              borderLeft: `4px solid ${index === 0 ? '#22c55e' : '#e2e8f0'}`,
                            }}
                          >
                            <Flex justify="between" align="start">
                              <Box>
                                <Flex align="center" gap="2" mb="1">
                                  <Zap size={14} color={index === 0 ? '#22c55e' : '#94a3b8'} />
                                  <Text size="2" weight="bold">
                                    {item.action}
                                  </Text>
                                  {index === 0 && (
                                    <Badge color="green" variant="soft" size="1">
                                      Latest
                                    </Badge>
                                  )}
                                </Flex>
                                <Text size="2" color="gray">
                                  {item.details}
                                </Text>
                              </Box>
                              <Flex align="center" gap="1">
                                <Clock size={12} color="#94a3b8" />
                                <Text size="1" color="gray">
                                  {item.time.toLocaleTimeString()}
                                </Text>
                              </Flex>
                            </Flex>
                          </Box>
                        ))
                      )}
                    </Flex>
                  </ScrollArea>
                </Card>

                {/* System Info Card */}
                <Card
                  style={{
                    marginTop: '24px',
                    padding: '24px',
                    borderRadius: '20px',
                    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                    color: 'white',
                  }}
                >
                  <Flex justify="between" wrap="wrap" gap="4">
                    <Flex align="center" gap="3">
                      <Globe size={20} />
                      <Box>
                        <Text size="1" style={{ opacity: 0.7 }}>
                          Environment
                        </Text>
                        <Text size="3" weight="bold">
                          Production
                        </Text>
                      </Box>
                    </Flex>
                    <Flex align="center" gap="3">
                      <Shield size={20} />
                      <Box>
                        <Text size="1" style={{ opacity: 0.7 }}>
                          Security
                        </Text>
                        <Text size="3" weight="bold">
                          Protected
                        </Text>
                      </Box>
                    </Flex>
                    <Flex align="center" gap="3">
                      <Layers size={20} />
                      <Box>
                        <Text size="1" style={{ opacity: 0.7 }}>
                          Total Assets
                        </Text>
                        <Text size="3" weight="bold">
                          {products.length}
                        </Text>
                      </Box>
                    </Flex>
                    <Flex align="center" gap="3">
                      <Database size={20} />
                      <Box>
                        <Text size="1" style={{ opacity: 0.7 }}>
                          Storage
                        </Text>
                        <Text size="3" weight="bold">
                          {products
                            .reduce((acc, p) => acc + parseFloat(p.size || '0'), 0)
                            .toFixed(1)}{' '}
                          MB
                        </Text>
                      </Box>
                    </Flex>
                  </Flex>
                </Card>
              </Box>
            )}
          </Box>
        </ScrollArea>
      </Flex>

      {/* CREATE DIALOG */}
      <Dialog.Root open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <Dialog.Content style={{ maxWidth: 550, borderRadius: '24px', padding: '36px' }}>
          <Dialog.Title size="5" mb="2">
            Initialize New Model
          </Dialog.Title>
          <Dialog.Description size="2" mb="6" color="gray">
            Register a new furniture asset to the cloud.
          </Dialog.Description>

          <Flex direction="column" gap="5">
            <Flex gap="4">
              <label style={{ flex: 1 }}>
                <Text size="2" mb="1" weight="bold" as="div">
                  Model ID
                </Text>
                <TextField.Root
                  size="3"
                  type="number"
                  value={newId}
                  onChange={e => setNewId(e.target.value)}
                />
              </label>
              <label style={{ flex: 2 }}>
                <Text size="2" mb="1" weight="bold" as="div">
                  Product Name
                </Text>
                <TextField.Root
                  size="3"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                />
              </label>
            </Flex>

            <label>
              <Text size="2" mb="2" weight="bold" as="div">
                Target Product Line
              </Text>
              <Flex gap="4">
                <Button
                  size="3"
                  variant={newLine === 'product1' ? 'solid' : 'soft'}
                  onClick={() => setNewLine('product1')}
                  style={{ flex: 1, cursor: 'pointer' }}
                >
                  Standard
                </Button>
                <Button
                  size="3"
                  variant={newLine === 'product2' ? 'solid' : 'soft'}
                  onClick={() => setNewLine('product2')}
                  style={{ flex: 1, cursor: 'pointer' }}
                >
                  Prototype
                </Button>
              </Flex>
            </label>

            <label>
              <Text size="2" mb="1" weight="bold" as="div">
                Dimensions Metadata
              </Text>
              <TextField.Root
                size="3"
                placeholder="e.g. w200 h100 d50 (mm)"
                value={newDimensions}
                onChange={e => setNewDimensions(e.target.value)}
              />
            </label>

            <Box>
              <Text size="2" mb="2" weight="bold" as="div">
                Asset Uploads
              </Text>
              <Grid columns="2" gap="3">
                <Box
                  style={{
                    border: '2px dashed #e2e8f0',
                    borderRadius: '16px',
                    padding: '16px',
                    textAlign: 'center',
                    backgroundColor: selectedModelFile ? '#eff6ff' : 'transparent',
                    borderColor: selectedModelFile ? '#3b82f6' : '#e2e8f0',
                    transition: 'all 0.2s',
                  }}
                >
                  <input
                    type="file"
                    id="glb-file"
                    accept=".glb"
                    hidden
                    onChange={e => setSelectedModelFile(e.target.files?.[0] || null)}
                  />
                  <label htmlFor="glb-file" style={{ cursor: 'pointer', display: 'block' }}>
                    <Flex direction="column" align="center" gap="2">
                      <FileBox size={24} color={selectedModelFile ? 'var(--blue-9)' : '#94a3b8'} />
                      <Text size="2" weight="medium">
                        {selectedModelFile ? 'GLB Selected' : 'Upload .GLB'}
                      </Text>
                      {selectedModelFile && (
                        <Text size="1" color="blue">
                          {selectedModelFile.name}
                        </Text>
                      )}
                    </Flex>
                  </label>
                </Box>
                <Box
                  style={{
                    border: '2px dashed #e2e8f0',
                    borderRadius: '16px',
                    padding: '16px',
                    textAlign: 'center',
                    backgroundColor: selectedThumbFile ? '#f0fdf4' : 'transparent',
                    borderColor: selectedThumbFile ? '#22c55e' : '#e2e8f0',
                    transition: 'all 0.2s',
                  }}
                >
                  <input
                    type="file"
                    id="thumb-file"
                    accept="image/*"
                    hidden
                    onChange={e => setSelectedThumbFile(e.target.files?.[0] || null)}
                  />
                  <label htmlFor="thumb-file" style={{ cursor: 'pointer', display: 'block' }}>
                    <Flex direction="column" align="center" gap="2">
                      <ImageIcon
                        size={24}
                        color={selectedThumbFile ? 'var(--green-9)' : '#94a3b8'}
                      />
                      <Text size="2" weight="medium">
                        {selectedThumbFile ? 'Image Selected' : 'Upload Thumb'}
                      </Text>
                      {selectedThumbFile && (
                        <Text size="1" color="green">
                          {selectedThumbFile.name}
                        </Text>
                      )}
                    </Flex>
                  </label>
                </Box>
              </Grid>
            </Box>
          </Flex>

          <Flex gap="3" mt="8" justify="end">
            <Dialog.Close>
              <Button variant="soft" color="gray" size="3" style={{ cursor: 'pointer' }}>
                Abort
              </Button>
            </Dialog.Close>
            <Button
              size="3"
              onClick={handleAdd}
              disabled={loading || !newName || !newId || !selectedModelFile}
              style={{ cursor: 'pointer' }}
            >
              Register Asset
            </Button>
          </Flex>
        </Dialog.Content>
      </Dialog.Root>

      {/* EDIT DIALOG */}
      <Dialog.Root
        open={isEditDialogOpen}
        onOpenChange={val => {
          if (!val) setSelectedThumbFile(null)
          setIsEditDialogOpen(val)
        }}
      >
        <Dialog.Content style={{ maxWidth: 500, borderRadius: '24px', padding: '32px' }}>
          <Dialog.Title size="4" mb="4">
            Update Parameters
          </Dialog.Title>
          <Flex direction="column" gap="4">
            <label>
              <Text size="2" mb="1" weight="bold" as="div">
                Product Name
              </Text>
              <TextField.Root
                size="3"
                value={editingProduct?.name || ''}
                onChange={e =>
                  setEditingProduct(prev => (prev ? { ...prev, name: e.target.value } : null))
                }
              />
            </label>
            <label>
              <Text size="2" mb="1" weight="bold" as="div">
                Product Line
              </Text>
              <Flex gap="4" mt="1">
                <Button
                  size="2"
                  variant={editingProduct?.line === 'product1' ? 'solid' : 'soft'}
                  onClick={() =>
                    setEditingProduct(prev => (prev ? { ...prev, line: 'product1' } : null))
                  }
                  style={{ flex: 1, cursor: 'pointer' }}
                >
                  Standard
                </Button>
                <Button
                  size="2"
                  variant={editingProduct?.line === 'product2' ? 'solid' : 'soft'}
                  onClick={() =>
                    setEditingProduct(prev => (prev ? { ...prev, line: 'product2' } : null))
                  }
                  style={{ flex: 1, cursor: 'pointer' }}
                >
                  Prototype
                </Button>
              </Flex>
            </label>
            <label>
              <Text size="2" mb="1" weight="bold" as="div">
                Dimensions
              </Text>
              <TextField.Root
                size="3"
                value={editingProduct?.dimensions || ''}
                onChange={e =>
                  setEditingProduct(prev => (prev ? { ...prev, dimensions: e.target.value } : null))
                }
              />
            </label>
            <Box>
              <Text size="2" mb="2" weight="bold" as="div">
                Replace Thumbnail (Optional)
              </Text>
              <Box
                style={{
                  border: '2px dashed #e2e8f0',
                  borderRadius: '16px',
                  padding: '16px',
                  textAlign: 'center',
                }}
              >
                <input
                  type="file"
                  id="edit-thumb"
                  accept="image/*"
                  hidden
                  onChange={e => setSelectedThumbFile(e.target.files?.[0] || null)}
                />
                <label htmlFor="edit-thumb" style={{ cursor: 'pointer' }}>
                  <Flex align="center" justify="center" gap="3">
                    <ImageIcon size={20} color={selectedThumbFile ? 'var(--green-9)' : '#94a3b8'} />
                    <Text size="2" color="gray">
                      {selectedThumbFile ? selectedThumbFile.name : 'Click to select new image'}
                    </Text>
                  </Flex>
                </label>
              </Box>
            </Box>
          </Flex>
          <Flex gap="3" mt="8" justify="end">
            <Dialog.Close>
              <Button variant="soft" color="gray" style={{ cursor: 'pointer' }}>
                Cancel
              </Button>
            </Dialog.Close>
            <Button onClick={handleUpdate} disabled={loading} style={{ cursor: 'pointer' }}>
              Commit Changes
            </Button>
          </Flex>
        </Dialog.Content>
      </Dialog.Root>

      {/* DELETE SAFETY MODAL */}
      <Dialog.Root open={!!productToDelete} onOpenChange={val => !val && setProductToDelete(null)}>
        <Dialog.Content style={{ maxWidth: 450, borderRadius: '24px', padding: '32px' }}>
          <Dialog.Title size="5" mb="2" color="red">
            Danger Zone
          </Dialog.Title>
          <Dialog.Description size="2" mb="6" color="gray">
            You are about to permanently delete <Text weight="bold">{productToDelete?.name}</Text>.
            This action cannot be undone.
          </Dialog.Description>

          <Flex direction="column" gap="4">
            <Box
              style={{
                backgroundColor: '#FEF2F2',
                padding: '16px',
                borderRadius: '12px',
                border: '1px solid #FECACA',
              }}
            >
              <Text size="2" color="red" weight="medium">
                Please type <Text weight="bold">DELETE</Text> to confirm.
              </Text>
            </Box>
            <TextField.Root
              placeholder="DELETE"
              value={deleteConfirmation}
              onChange={e => setDeleteConfirmation(e.target.value)}
              style={{ borderColor: 'red' }}
            />
          </Flex>

          <Flex gap="3" mt="6" justify="end">
            <Dialog.Close>
              <Button variant="soft" color="gray" style={{ cursor: 'pointer' }}>
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              color="red"
              onClick={handleDelete}
              disabled={loading || deleteConfirmation !== 'DELETE'}
              style={{ cursor: 'pointer' }}
            >
              {loading ? <Spinner /> : 'Delete Permanently'}
            </Button>
          </Flex>
        </Dialog.Content>
      </Dialog.Root>
    </Flex>
  )
}

function NavButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean
  icon: React.ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <Box
      onClick={onClick}
      style={{
        padding: '12px 16px',
        borderRadius: '12px',
        cursor: 'pointer',
        backgroundColor: active ? '#F1F5F9' : 'transparent',
        color: active ? '#0F172A' : '#64748B',
        transition: 'all 0.2s ease',
      }}
    >
      <Flex align="center" gap="3">
        {icon}
        <Text size="2" weight={active ? 'bold' : 'medium'}>
          {label}
        </Text>
      </Flex>
    </Box>
  )
}

function StatCard({
  label,
  value,
  icon,
  color = 'blue',
  trend,
}: {
  label: string
  value: string
  icon: React.ReactNode
  color?: 'blue' | 'green' | 'orange' | 'purple' | 'gray'
  trend?: string
}) {
  const bgColors = {
    blue: '#E0F2FE',
    green: '#DCFCE7',
    orange: '#FFEDD5',
    purple: '#F3E8FF',
    gray: '#F1F5F9',
  }
  const textColors = {
    blue: '#0369A1',
    green: '#15803D',
    orange: '#C2410C',
    purple: '#7E22CE',
    gray: '#475569',
  }

  return (
    <Card
      style={{
        padding: '24px',
        borderRadius: '20px',
        boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
        border: 'none',
      }}
    >
      <Flex justify="between" align="start">
        <Box>
          <Text
            size="1"
            color="gray"
            weight="medium"
            style={{ textTransform: 'uppercase', letterSpacing: '0.8px', fontSize: '11px' }}
          >
            {label}
          </Text>
          <Text
            size="7"
            weight="bold"
            style={{ marginTop: '8px', display: 'block', letterSpacing: '-1px' }}
          >
            {value}
          </Text>
          {trend && (
            <Text size="2" color="gray" style={{ marginTop: '4px' }}>
              {trend}
            </Text>
          )}
        </Box>
        <Box
          style={{
            padding: '12px',
            borderRadius: '14px',
            backgroundColor: bgColors[color],
            color: textColors[color],
          }}
        >
          {icon}
        </Box>
      </Flex>
    </Card>
  )
}
