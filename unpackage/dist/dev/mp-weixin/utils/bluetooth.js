"use strict";
const common_vendor = require("../common/vendor.js");
class BluetoothManager {
  constructor() {
    this.devices = [];
    this.connectedDevice = null;
    this.services = [];
    this.characteristics = [];
    this.isScanning = false;
    this.scanTime = 0;
    this.scanTimer = null;
    this.onBluetoothStateChange = this.onBluetoothStateChange.bind(this);
    this.onBluetoothDeviceFound = this.onBluetoothDeviceFound.bind(this);
  }
  /**
   * 检测蓝牙适配器状态
   */
  async checkBluetoothAdapter() {
    try {
      const res = await common_vendor.index.getBluetoothAdapterState();
      return {
        success: true,
        available: res.available,
        discovering: res.discovering,
        state: res
      };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 打开蓝牙适配器
   */
  async openBluetoothAdapter() {
    try {
      await common_vendor.index.openBluetoothAdapter();
      return { success: true };
    } catch (error) {
      let message = "打开蓝牙失败";
      if (error.errCode === 10001) {
        message = "当前设备不支持蓝牙";
      } else if (error.errCode === 10002) {
        message = "蓝牙未开启，请在系统设置中开启蓝牙";
      } else if (error.errCode === 10003) {
        message = "蓝牙适配器不可用";
      }
      return {
        success: false,
        error: message,
        detail: error.errMsg || error.message
      };
    }
  }
  /**
   * 关闭蓝牙适配器
   */
  async closeBluetoothAdapter() {
    try {
      await this.stopBluetoothDiscovery();
      if (this.connectedDevice) {
        await this.disconnectDevice();
      }
      await common_vendor.index.closeBluetoothAdapter();
      this.devices = [];
      this.connectedDevice = null;
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 监听蓝牙适配器状态变化
   */
  listenBluetoothState() {
    common_vendor.index.onBluetoothAdapterStateChange(this.onBluetoothStateChange);
  }
  /**
   * 蓝牙状态变化回调
   */
  onBluetoothStateChange(res) {
    common_vendor.index.__f__("log", "at utils/bluetooth.js:102", "蓝牙状态变化:", res);
    if (typeof this.onStateChange === "function") {
      this.onStateChange(res);
    }
    if (!res.available) {
      this.stopBluetoothDiscovery();
      this.connectedDevice = null;
    }
  }
  /**
   * 开始搜索设备
   */
  async startBluetoothDiscovery(options = {}) {
    if (this.isScanning)
      return { success: false, error: "正在搜索中" };
    try {
      this.devices = [];
      common_vendor.index.onBluetoothDeviceFound(this.onBluetoothDeviceFound);
      await common_vendor.index.startBluetoothDevicesDiscovery({
        services: options.services || [],
        allowDuplicatesKey: options.allowDuplicatesKey || false,
        interval: options.interval || 0,
        powerLevel: options.powerLevel || "medium"
      });
      this.isScanning = true;
      this.scanTime = 0;
      this.scanTimer = setInterval(() => {
        this.scanTime++;
        const duration = options.duration || 15;
        if (this.scanTime >= duration) {
          this.stopBluetoothDiscovery();
        }
      }, 1e3);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 停止搜索设备
   */
  async stopBluetoothDiscovery() {
    if (!this.isScanning)
      return { success: false, error: "未在搜索中" };
    try {
      await common_vendor.index.stopBluetoothDevicesDiscovery();
      common_vendor.index.offBluetoothDeviceFound(this.onBluetoothDeviceFound);
      this.isScanning = false;
      this.scanTime = 0;
      if (this.scanTimer) {
        clearInterval(this.scanTimer);
        this.scanTimer = null;
      }
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 发现设备回调
   */
  onBluetoothDeviceFound(res) {
    if (res.devices && res.devices.length) {
      res.devices.forEach((device) => {
        if (device.name || device.localName || device.deviceId) {
          const existingIndex = this.devices.findIndex((d) => d.deviceId === device.deviceId);
          if (existingIndex === -1) {
            this.devices.push({
              ...device,
              name: device.name || device.localName || "未知设备",
              RSSI: device.RSSI || -100
            });
          } else {
            this.devices[existingIndex] = {
              ...this.devices[existingIndex],
              ...device,
              RSSI: device.RSSI || this.devices[existingIndex].RSSI
            };
          }
        }
      });
      if (typeof this.onDeviceUpdate === "function") {
        this.onDeviceUpdate([...this.devices]);
      }
    }
  }
  /**
   * 连接设备
   */
  async connectDevice(deviceId) {
    try {
      await this.stopBluetoothDiscovery();
      await common_vendor.index.createBLEConnection({ deviceId });
      const device = this.devices.find((d) => d.deviceId === deviceId);
      if (device) {
        this.connectedDevice = { ...device };
      } else {
        this.connectedDevice = { deviceId };
      }
      return {
        success: true,
        device: this.connectedDevice
      };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 断开设备连接
   */
  async disconnectDevice() {
    if (!this.connectedDevice) {
      return { success: false, error: "没有已连接的设备" };
    }
    try {
      await common_vendor.index.closeBLEConnection({
        deviceId: this.connectedDevice.deviceId
      });
      const disconnectedDevice = { ...this.connectedDevice };
      this.connectedDevice = null;
      this.services = [];
      this.characteristics = [];
      return {
        success: true,
        device: disconnectedDevice
      };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 获取设备服务
   */
  async getDeviceServices(deviceId) {
    try {
      const res = await common_vendor.index.getBLEDeviceServices({ deviceId });
      this.services = res.services;
      return {
        success: true,
        services: this.services
      };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 获取服务特征值
   */
  async getDeviceCharacteristics(deviceId, serviceId) {
    try {
      const res = await common_vendor.index.getBLEDeviceCharacteristics({
        deviceId,
        serviceId
      });
      this.characteristics = res.characteristics;
      return {
        success: true,
        characteristics: this.characteristics
      };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 写入数据
   */
  async writeData(deviceId, serviceId, characteristicId, data) {
    try {
      await common_vendor.index.writeBLECharacteristicValue({
        deviceId,
        serviceId,
        characteristicId,
        value: data
      });
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 读取数据
   */
  async readData(deviceId, serviceId, characteristicId) {
    try {
      const res = await common_vendor.index.readBLECharacteristicValue({
        deviceId,
        serviceId,
        characteristicId
      });
      return {
        success: true,
        data: res.characteristic.value
      };
    } catch (error) {
      return {
        success: false,
        error: error.errMsg || error.message
      };
    }
  }
  /**
   * 监听特征值变化
   */
  notifyCharacteristicValue(deviceId, serviceId, characteristicId) {
    return new Promise((resolve, reject) => {
      common_vendor.index.notifyBLECharacteristicValueChange({
        deviceId,
        serviceId,
        characteristicId,
        state: true,
        success: () => {
          common_vendor.index.onBLECharacteristicValueChange((res) => {
            if (typeof this.onCharacteristicValueChange === "function") {
              this.onCharacteristicValueChange(res);
            }
          });
          resolve({ success: true });
        },
        fail: (error) => {
          reject({
            success: false,
            error: error.errMsg || error.message
          });
        }
      });
    });
  }
  /**
   * 获取已连接的设备
   */
  getConnectedDevices() {
    return new Promise((resolve, reject) => {
      common_vendor.index.getConnectedBluetoothDevices({
        success: (res) => {
          resolve({
            success: true,
            devices: res.devices
          });
        },
        fail: (error) => {
          reject({
            success: false,
            error: error.errMsg || error.message
          });
        }
      });
    });
  }
  /**
   * 清理资源
   */
  cleanup() {
    common_vendor.index.offBluetoothAdapterStateChange();
    common_vendor.index.offBluetoothDeviceFound();
    if (this.isScanning) {
      this.stopBluetoothDiscovery();
    }
    if (this.connectedDevice) {
      this.disconnectDevice();
    }
    common_vendor.index.closeBluetoothAdapter();
    this.devices = [];
    this.connectedDevice = null;
    this.services = [];
    this.characteristics = [];
  }
  /**
   * 事件回调设置
   */
  setOnStateChange(callback) {
    this.onStateChange = callback;
  }
  setOnDeviceUpdate(callback) {
    this.onDeviceUpdate = callback;
  }
  setOnCharacteristicValueChange(callback) {
    this.onCharacteristicValueChange = callback;
  }
  /**
   * 获取设备信号强度级别
   */
  static getRssiLevel(rssi) {
    if (rssi >= -50)
      return "strong";
    if (rssi >= -70)
      return "good";
    if (rssi >= -90)
      return "weak";
    return "very-weak";
  }
  /**
   * 格式化设备ID
   */
  static formatDeviceId(deviceId) {
    if (!deviceId)
      return "";
    if (deviceId.length <= 20)
      return deviceId;
    return `${deviceId.substring(0, 10)}...${deviceId.substring(deviceId.length - 10)}`;
  }
}
const bluetoothManager = new BluetoothManager();
const bluetoothUtils = {
  getRssiLevel: BluetoothManager.getRssiLevel,
  formatDeviceId: BluetoothManager.formatDeviceId
};
exports.bluetoothManager = bluetoothManager;
exports.bluetoothUtils = bluetoothUtils;
//# sourceMappingURL=../../.sourcemap/mp-weixin/utils/bluetooth.js.map
