/**
 * 蓝牙工具类
 * 封装所有蓝牙相关操作
 */

class BluetoothManager {
  constructor() {
    this.devices = []
    this.connectedDevice = null
    this.services = []
    this.characteristics = []
    this.isScanning = false
    this.scanTime = 0
    this.scanTimer = null
    
    // 绑定方法
    this.onBluetoothStateChange = this.onBluetoothStateChange.bind(this)
    this.onBluetoothDeviceFound = this.onBluetoothDeviceFound.bind(this)
  }

  /**
   * 检测蓝牙适配器状态
   */
  async checkBluetoothAdapter() {
    try {
      const res = await uni.getBluetoothAdapterState()
      return {
        success: true,
        available: res.available,
        discovering: res.discovering,
        state: res
      }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 打开蓝牙适配器
   */
  async openBluetoothAdapter() {
    try {
      await uni.openBluetoothAdapter()
      return { success: true }
    } catch (error) {
      let message = '打开蓝牙失败'
      if (error.errCode === 10001) {
        message = '当前设备不支持蓝牙'
      } else if (error.errCode === 10002) {
        message = '蓝牙未开启，请在系统设置中开启蓝牙'
      } else if (error.errCode === 10003) {
        message = '蓝牙适配器不可用'
      }
      
      return {
        success: false,
        error: message,
        detail: error.errMsg || error.message
      }
    }
  }

  /**
   * 关闭蓝牙适配器
   */
  async closeBluetoothAdapter() {
    try {
      // 停止搜索
      await this.stopBluetoothDiscovery()
      // 断开连接
      if (this.connectedDevice) {
        await this.disconnectDevice()
      }
      
      await uni.closeBluetoothAdapter()
      this.devices = []
      this.connectedDevice = null
      
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 监听蓝牙适配器状态变化
   */
  listenBluetoothState() {
    uni.onBluetoothAdapterStateChange(this.onBluetoothStateChange)
  }

  /**
   * 蓝牙状态变化回调
   */
  onBluetoothStateChange(res) {
    console.log('蓝牙状态变化:', res)
    
    if (typeof this.onStateChange === 'function') {
      this.onStateChange(res)
    }
    
    if (!res.available) {
      this.stopBluetoothDiscovery()
      this.connectedDevice = null
    }
  }

  /**
   * 开始搜索设备
   */
  async startBluetoothDiscovery(options = {}) {
    if (this.isScanning) return { success: false, error: '正在搜索中' }
    
    try {
      // 清空设备列表
      this.devices = []
      
      // 监听设备发现
      uni.onBluetoothDeviceFound(this.onBluetoothDeviceFound)
      
      // 开始搜索
      await uni.startBluetoothDevicesDiscovery({
        services: options.services || [],
        allowDuplicatesKey: options.allowDuplicatesKey || false,
        interval: options.interval || 0,
        powerLevel: options.powerLevel || 'medium'
      })
      
      this.isScanning = true
      this.scanTime = 0
      
      // 启动计时器
      this.scanTimer = setInterval(() => {
        this.scanTime++
        
        // 自动停止时间（默认15秒）
        const duration = options.duration || 15
        if (this.scanTime >= duration) {
          this.stopBluetoothDiscovery()
        }
      }, 1000)
      
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 停止搜索设备
   */
  async stopBluetoothDiscovery() {
    if (!this.isScanning) return { success: false, error: '未在搜索中' }
    
    try {
      await uni.stopBluetoothDevicesDiscovery()
      uni.offBluetoothDeviceFound(this.onBluetoothDeviceFound)
      
      this.isScanning = false
      this.scanTime = 0
      
      if (this.scanTimer) {
        clearInterval(this.scanTimer)
        this.scanTimer = null
      }
      
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 发现设备回调
   */
  onBluetoothDeviceFound(res) {
    if (res.devices && res.devices.length) {
      res.devices.forEach(device => {
        if (device.name || device.localName || device.deviceId) {
          const existingIndex = this.devices.findIndex(d => d.deviceId === device.deviceId)
          
          if (existingIndex === -1) {
            // 新设备
            this.devices.push({
              ...device,
              name: device.name || device.localName || '未知设备',
              RSSI: device.RSSI || -100
            })
          } else {
            // 更新现有设备
            this.devices[existingIndex] = {
              ...this.devices[existingIndex],
              ...device,
              RSSI: device.RSSI || this.devices[existingIndex].RSSI
            }
          }
        }
      })
      
      // 触发设备更新回调
      if (typeof this.onDeviceUpdate === 'function') {
        this.onDeviceUpdate([...this.devices])
      }
    }
  }

  /**
   * 连接设备
   */
  async connectDevice(deviceId) {
    try {
      // 停止搜索
      await this.stopBluetoothDiscovery()
      
      // 创建连接
      await uni.createBLEConnection({ deviceId })
      
      // 保存连接的设备信息
      const device = this.devices.find(d => d.deviceId === deviceId)
      if (device) {
        this.connectedDevice = { ...device }
      } else {
        this.connectedDevice = { deviceId }
      }
      
      return { 
        success: true, 
        device: this.connectedDevice 
      }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 断开设备连接
   */
  async disconnectDevice() {
    if (!this.connectedDevice) {
      return { success: false, error: '没有已连接的设备' }
    }
    
    try {
      await uni.closeBLEConnection({ 
        deviceId: this.connectedDevice.deviceId 
      })
      
      const disconnectedDevice = { ...this.connectedDevice }
      this.connectedDevice = null
      this.services = []
      this.characteristics = []
      
      return { 
        success: true, 
        device: disconnectedDevice 
      }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 获取设备服务
   */
  async getDeviceServices(deviceId) {
    try {
      const res = await uni.getBLEDeviceServices({ deviceId })
      this.services = res.services
      
      return { 
        success: true, 
        services: this.services 
      }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 获取服务特征值
   */
  async getDeviceCharacteristics(deviceId, serviceId) {
    try {
      const res = await uni.getBLEDeviceCharacteristics({
        deviceId,
        serviceId
      })
      
      this.characteristics = res.characteristics
      
      return { 
        success: true, 
        characteristics: this.characteristics 
      }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 写入数据
   */
  async writeData(deviceId, serviceId, characteristicId, data) {
    try {
      await uni.writeBLECharacteristicValue({
        deviceId,
        serviceId,
        characteristicId,
        value: data
      })
      
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 读取数据
   */
  async readData(deviceId, serviceId, characteristicId) {
    try {
      const res = await uni.readBLECharacteristicValue({
        deviceId,
        serviceId,
        characteristicId
      })
      
      return { 
        success: true, 
        data: res.characteristic.value 
      }
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      }
    }
  }

  /**
   * 监听特征值变化
   */
  notifyCharacteristicValue(deviceId, serviceId, characteristicId) {
    return new Promise((resolve, reject) => {
      uni.notifyBLECharacteristicValueChange({
        deviceId,
        serviceId,
        characteristicId,
        state: true,
        success: () => {
          uni.onBLECharacteristicValueChange((res) => {
            if (typeof this.onCharacteristicValueChange === 'function') {
              this.onCharacteristicValueChange(res)
            }
          })
          resolve({ success: true })
        },
        fail: (error) => {
          reject({ 
            success: false, 
            error: error.errMsg || error.message 
          })
        }
      })
    })
  }

  /**
   * 获取已连接的设备
   */
  getConnectedDevices() {
    return new Promise((resolve, reject) => {
      uni.getConnectedBluetoothDevices({
        success: (res) => {
          resolve({ 
            success: true, 
            devices: res.devices 
          })
        },
        fail: (error) => {
          reject({ 
            success: false, 
            error: error.errMsg || error.message 
          })
        }
      })
    })
  }

  /**
   * 清理资源
   */
  cleanup() {
    // 移除监听
    uni.offBluetoothAdapterStateChange()
    uni.offBluetoothDeviceFound()
    
    // 停止搜索
    if (this.isScanning) {
      this.stopBluetoothDiscovery()
    }
    
    // 断开连接
    if (this.connectedDevice) {
      this.disconnectDevice()
    }
    
    // 关闭适配器
    uni.closeBluetoothAdapter()
    
    this.devices = []
    this.connectedDevice = null
    this.services = []
    this.characteristics = []
  }

  /**
   * 事件回调设置
   */
  setOnStateChange(callback) {
    this.onStateChange = callback
  }

  setOnDeviceUpdate(callback) {
    this.onDeviceUpdate = callback
  }

  setOnCharacteristicValueChange(callback) {
    this.onCharacteristicValueChange = callback
  }

  /**
   * 获取设备信号强度级别
   */
  static getRssiLevel(rssi) {
    if (rssi >= -50) return 'strong'
    if (rssi >= -70) return 'good'
    if (rssi >= -90) return 'weak'
    return 'very-weak'
  }

  /**
   * 格式化设备ID
   */
  static formatDeviceId(deviceId) {
    if (!deviceId) return ''
    if (deviceId.length <= 20) return deviceId
    return `${deviceId.substring(0, 10)}...${deviceId.substring(deviceId.length - 10)}`
  }
}

// 导出单例实例
export const bluetoothManager = new BluetoothManager()

// 导出工具函数
export const bluetoothUtils = {
  getRssiLevel: BluetoothManager.getRssiLevel,
  formatDeviceId: BluetoothManager.formatDeviceId
}

export default BluetoothManager