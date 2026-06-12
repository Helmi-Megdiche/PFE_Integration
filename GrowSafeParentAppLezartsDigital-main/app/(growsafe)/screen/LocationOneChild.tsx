import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useMemo, useState } from 'react';
import { Dimensions, StyleSheet, Text, TouchableOpacity, View, Image, ActivityIndicator } from "react-native";
import { Ionicons } from '@expo/vector-icons';
import NavBar from './NavBar';
import { Link, useLocalSearchParams } from 'expo-router';
import { useTranslation } from "react-i18next";
import axiosInstance from '@/lib/config';
import { WebView } from 'react-native-webview';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const SELECTED_CHILD_KEY = "selected_child_for_task";

const calculateMarkerPosition = () => {
  return { x: screenWidth * 0.5, y: screenHeight * 0.3 };
};

const fallbackChildImage = require('../../../assets/images/childManPicture.png');

export default function LocationOneChild() {
  const { t } = useTranslation();
  const params = useLocalSearchParams();

  const paramIdenf = useMemo(() => {
    const rawId = Array.isArray(params?.idenf) ? params.idenf[0] : params?.idenf;
    const parsed = Number(rawId);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [params]);

  const [normalizedIdenf, setNormalizedIdenf] = useState<number | null>(paramIdenf);
  const [child, setChild] = useState<any>(null);
  const [selectedChild, setSelectedChild] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const buildImageSource = (imageUrl: string) => {
    if (imageUrl && typeof imageUrl === "string" && imageUrl.trim() !== "") {
      return { uri: imageUrl };
    }
    return fallbackChildImage;
  };

  const formatLastSeen = (timeValue: any) => {
    if (!timeValue || timeValue === "none") return "No time available";
    return String(timeValue);
  };

  const formatAddress = (latitude: any, longitude: any) => {
    if (!latitude || !longitude || latitude === "none" || longitude === "none") {
      return "Location not available";
    }
    return `Lat: ${latitude}, Lng: ${longitude}`;
  };

  const mapApiDataToChild = (data: any) => {
    const apiChild = data?.child || {};
    const tracking = data?.tracking || {};

    const fullName = `${apiChild.prenom || ""} ${apiChild.nom || ""}`.trim() || "Child";

    return {
      id: apiChild.idenf,
      idenf: apiChild.idenf,
      name: fullName,
      profilePic: buildImageSource(apiChild.image),
      status: tracking.service_should_run ? "Tracking active" : "Tracking stopped",
      lastSeen: formatLastSeen(tracking.time),
      battery: null,
      address: formatAddress(tracking.latitude, tracking.longitude),
      latitude: tracking.latitude,
      longitude: tracking.longitude,
      accuracy: tracking.accuracy_meters,
      speed: tracking.speed_mps,
      altitude: tracking.altitude_meters,
      provider: tracking.provider,
      isMock: tracking.is_mock,
    };
  };

  useEffect(() => {
    const loadId = async () => {
      if (paramIdenf) {
        setNormalizedIdenf(paramIdenf);
        return;
      }

      try {
        const storedChild = await AsyncStorage.getItem(SELECTED_CHILD_KEY);

        if (storedChild) {
          const parsed = JSON.parse(storedChild);
          const storedId = Number(
            parsed?.idenf ??
            parsed?.id ??
            parsed?.raw?.idenf ??
            parsed?.raw?.id
          );

          if (Number.isFinite(storedId) && storedId > 0) {
            setNormalizedIdenf(storedId);
            return;
          }
        }

        setNormalizedIdenf(null);
      } catch (e) {
        console.log("Error reading selected child:", e);
        setNormalizedIdenf(null);
      }
    };

    loadId();
  }, [paramIdenf]);

  const fetchLocation = async () => {
    try {
      setLoading(true);
      setError('');

      if (!normalizedIdenf) {
        setChild(null);
        setSelectedChild(null);
        setError("Invalid child id");
        return;
      }

      const res = await axiosInstance.get(`/parents/get-location/${normalizedIdenf}`);
      const mappedChild = mapApiDataToChild(res.data);

      setChild(mappedChild);
      setSelectedChild(mappedChild);
    } catch (err: any) {
      const backendError =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        "Failed to fetch location";

      console.error("Failed to fetch child location:", err?.response?.data || err?.message || err);

      setChild(null);
      setSelectedChild(null);
      setError(backendError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocation();

    const interval = setInterval(() => {
      fetchLocation();
    }, 40000);

    return () => clearInterval(interval);
  }, [normalizedIdenf]);

  const handleChildPress = (childData: any) => {
    setSelectedChild(childData);
  };

  const handleRefresh = () => {
    fetchLocation();
  };

  const handleBackPress = () => {
    console.log("Back button pressed");
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Tracking active":
        return "#4CAF50";
      case "Tracking stopped":
        return "#F44336";
      default:
        return "#9E9E9E";
    }
  };

  const getBatteryColor = (battery: number | null) => {
    if (battery === null || battery === undefined) return "#9E9E9E";
    if (battery > 70) return "#4CAF50";
    if (battery > 30) return "#FF9800";
    return "#F44336";
  };

  const generateHTML = (lat: string | number, lon: string | number, childName?: string) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>Map</title>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <style>
        html, body, #map {
          height: 100%;
          width: 100%;
          margin: 0;
          padding: 0;
          overflow: hidden;
          background: #f5f5f5;
        }
        .leaflet-control-container {
          font-size: 12px;
        }
      </style>
    </head>
    <body>
      <div id="map"></div>

      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <script>
        var lat = ${Number(lat)};
        var lon = ${Number(lon)};
        var map = L.map('map', {
          zoomControl: false
        }).setView([lat, lon], 15);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap contributors'
        }).addTo(map);

        var marker = L.marker([lat, lon]).addTo(map);
        marker.bindPopup('${String(childName || "Current Location").replace(/'/g, "\\'")}').openPopup();
      </script>
    </body>
    </html>
  `;

  const hasValidCoords =
    !!child &&
    child.latitude &&
    child.longitude &&
    child.latitude !== "none" &&
    child.longitude !== "none" &&
    !Number.isNaN(Number(child.latitude)) &&
    !Number.isNaN(Number(child.longitude));

  const position = calculateMarkerPosition();

  return (
    <View style={Styles.container}>
      <View>
        <NavBar />
      </View>

      <TouchableOpacity style={Styles.backButton} onPress={handleBackPress}>
        <Link href="./ControllePage">
          <Ionicons name="arrow-back" size={28} color="#000000" />
        </Link>
      </TouchableOpacity>

      <View style={Styles.mapContainer}>
        {hasValidCoords ? (
          <WebView
            originWhitelist={['*']}
            source={{
              html: generateHTML(child.latitude, child.longitude, child.name),
            }}
            style={Styles.webview}
            javaScriptEnabled
            domStorageEnabled
            scrollEnabled={false}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <View style={Styles.mapFallback}>
            <Text style={Styles.mapFallbackText}>Map not available</Text>
          </View>
        )}

        <View style={Styles.titleOverlay}>
          <Text style={Styles.titleText}>{t("growSafe.screen.LocationOneChild.title")}</Text>
          <Text style={Styles.subtitleText}>{t("growSafe.screen.LocationOneChild.subtitle")}</Text>
        </View>

        {loading && (
          <View style={Styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#EF7E56" />
            <Text style={Styles.loadingText}>Loading location...</Text>
          </View>
        )}

        {!loading && !error && child && (
          <TouchableOpacity
            key={child.id}
            style={[
              Styles.markerContainer,
              {
                position: 'absolute',
                left: position.x - 20,
                top: position.y - 20,
              }
            ]}
            onPress={() => handleChildPress(child)}
            activeOpacity={0.7}
          >
            <Image
              source={child.profilePic}
              style={Styles.markerImage}
            />
            <View style={[Styles.markerDot, { backgroundColor: getStatusColor(child.status) }]} />

            <View style={Styles.markerNameBadge}>
              <Text style={Styles.markerNameText}>{child.name}</Text>
            </View>
          </TouchableOpacity>
        )}

        <View style={Styles.mapControls}>
          <TouchableOpacity style={Styles.mapControlButton} onPress={handleRefresh}>
            <Ionicons name="refresh" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity style={Styles.mapControlButton} onPress={handleRefresh}>
            <Ionicons name="locate" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {!loading && !!error && (
          <View style={Styles.errorCard}>
            <Text style={Styles.errorText}>{error}</Text>
          </View>
        )}

        {!loading && !error && selectedChild && (
          <View style={Styles.selectedChildCard}>
            <Image source={selectedChild.profilePic} style={Styles.selectedChildImage} />
            <View style={Styles.selectedChildInfo}>
              <Text style={Styles.selectedChildName}>{selectedChild.name}</Text>

              <View style={Styles.selectedChildDetails}>
                <View style={[Styles.statusBadge, { backgroundColor: getStatusColor(selectedChild.status) }]}>
                  <Text style={Styles.statusText}>{selectedChild.status}</Text>
                </View>

                <Text style={Styles.lastSeenText}>{selectedChild.lastSeen}</Text>
              </View>

              <Text style={Styles.addressText}>{selectedChild.address}</Text>

              <View style={Styles.batteryContainer}>
                <Ionicons
                  name="battery-charging"
                  size={16}
                  color={getBatteryColor(selectedChild.battery)}
                />
                <Text style={[Styles.batteryText, { color: getBatteryColor(selectedChild.battery) }]}>
                  {selectedChild.battery === null || selectedChild.battery === undefined ? "--" : `${selectedChild.battery}%`}
                </Text>
              </View>
            </View>

            <TouchableOpacity style={Styles.closeButton} onPress={() => setSelectedChild(null)}>
              <Ionicons name="close" size={20} color="#666" />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    position: 'absolute',
    top: screenHeight * 0.1,
    left: screenWidth * 0.04,
    zIndex: 10,
    padding: 10,
  },
  mapContainer: {
    flex: 1,
    width: '100%',
    position: 'relative',
    marginTop: -10,
    overflow: 'hidden',
  },
  webview: {
    width: '100%',
    height: '100%',
  },
  mapFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: '#E9ECEF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapFallbackText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  titleOverlay: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 5,
    pointerEvents: 'none',
  },
  titleText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.06, 24),
    fontWeight: 'bold',
    color: '#EF7E56',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  subtitleText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.035, 14),
    color: '#FFFFFF',
    marginTop: 5,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  markerContainer: {
    alignItems: 'center',
    zIndex: 10,
  },
  markerImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 6,
  },
  markerDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginTop: -7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  markerNameBadge: {
    backgroundColor: 'rgba(239, 126, 86, 0.9)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  markerNameText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    fontFamily: 'Poppins',
  },
  mapControls: {
    position: 'absolute',
    top: 120,
    right: 20,
    flexDirection: 'column',
    gap: 10,
    zIndex: 10,
  },
  mapControlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(239, 126, 86, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  selectedChildCard: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 20,
  },
  selectedChildImage: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: '#EF7E56',
  },
  selectedChildInfo: {
    flex: 1,
    marginLeft: 20,
  },
  selectedChildName: {
    fontFamily: 'Poppins',
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: 5,
  },
  selectedChildDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
    flexWrap: 'wrap',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 15,
    marginRight: 10,
    marginBottom: 5,
  },
  statusText: {
    fontFamily: 'Poppins',
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  lastSeenText: {
    fontFamily: 'Poppins',
    fontSize: 13,
    color: '#666666',
  },
  addressText: {
    fontFamily: 'Poppins',
    fontSize: 13,
    color: '#333333',
    marginBottom: 5,
  },
  batteryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  batteryText: {
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 5,
  },
  closeButton: {
    padding: 10,
    backgroundColor: '#F8F9FA',
    borderRadius: 20,
  },
  loadingOverlay: {
    position: 'absolute',
    top: '45%',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 30,
  },
  loadingText: {
    marginTop: 10,
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
  errorCard: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    zIndex: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  errorText: {
    textAlign: 'center',
    color: '#F44336',
    fontWeight: 'bold',
    fontSize: 15,
  },
});