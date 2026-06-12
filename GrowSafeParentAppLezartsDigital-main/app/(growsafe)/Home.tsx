import { useSession } from "@/context/ctx";
import axiosInstance from "@/lib/config";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import ChildList from "./screen/ChildList";
import SecondeNavBar from "./screen/SecondeNavBar";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const fallbackChildImage = require("../../assets/images/childManPicture.png");

export default function Home() {
  const { t } = useTranslation();
  const { session } = useSession();
  const webViewRef = useRef<WebView>(null);

  const parentId = useMemo(() => {
    const parsed = Number(session?.parent?.idp);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [session]);

  const [children, setChildren] = useState<any[]>([]);
  const [selectedChild, setSelectedChild] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const buildImageSource = (imageUrl?: string | null) => {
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

  const buildStatus = (childItem: any) => {
    if (!childItem?.reachable) return "Offline";
    return childItem?.tracking?.service_should_run
      ? "Tracking active"
      : "Tracking stopped";
  };

  const mapApiDataToChild = (item: any) => {
    const apiChild = item?.child || {};
    const tracking = item?.tracking || {};

    const fullName =
      `${apiChild.prenom || ""} ${apiChild.nom || ""}`.trim() || "Child";

    return {
      id: apiChild.idenf,
      idenf: apiChild.idenf,
      name: fullName,
      imageUrl: apiChild.image || null,
      profilePic: buildImageSource(apiChild.image),
      status: buildStatus(item),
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
      reachable: item?.reachable ?? false,
      error: item?.error ?? null,
    };
  };

  const fetchChildrenLocations = useCallback(async () => {
    try {
      if (!parentId) {
        setChildren([]);
        setSelectedChild(null);
        return;
      }

      setLoading(true);

      const res = await axiosInstance.get(
        `/parents/get-all-children-locations/${parentId}`,
      );

      const list = Array.isArray(res?.data?.children) ? res.data.children : [];
      const mappedChildren = list.map(mapApiDataToChild);

      setChildren(mappedChildren);

      setSelectedChild((prev: any) => {
        if (!mappedChildren.length) return null;
        if (!prev) return mappedChildren[0];

        const found = mappedChildren.find(
          (item: any) => item.idenf === prev.idenf,
        );
        return found || mappedChildren[0];
      });
    } catch (err: any) {
      console.log(
        "Error fetching children locations:",
        err?.response?.data || err?.message || err,
      );
      setChildren([]);
      setSelectedChild(null);
    } finally {
      setLoading(false);
    }
  }, [parentId]);

  useEffect(() => {
    fetchChildrenLocations();

    const interval = setInterval(() => {
      fetchChildrenLocations();
    }, 40000);

    return () => clearInterval(interval);
  }, [fetchChildrenLocations]);

  const handleRefresh = () => {
    console.log("Refreshing locations...");
    fetchChildrenLocations();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Tracking active":
        return "#4CAF50";
      case "Tracking stopped":
        return "#F44336";
      case "Offline":
        return "#9E9E9E";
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

  const childrenWithCoords = children.filter(
    (child) =>
      child.latitude &&
      child.longitude &&
      child.latitude !== "none" &&
      child.longitude !== "none" &&
      !Number.isNaN(Number(child.latitude)) &&
      !Number.isNaN(Number(child.longitude)),
  );

  const generateHTML = (items: any[]) => {
    const validItems = items
      .filter(
        (child) =>
          child.latitude &&
          child.longitude &&
          child.latitude !== "none" &&
          child.longitude !== "none",
      )
      .map((child) => ({
        id: child.idenf,
        name: child.name,
        lat: Number(child.latitude),
        lng: Number(child.longitude),
        status: child.status,
        imageUrl: child.imageUrl || "",
      }));

    const center =
      validItems.length > 0 ? validItems[0] : { lat: 36.8065, lng: 10.1815 };

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Children Map</title>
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

          .child-marker {
            display: flex;
            flex-direction: column;
            align-items: center;
            transform: translateY(-10px);
          }

          .child-photo-wrap {
            width: 50px;
            height: 50px;
            border-radius: 25px;
            border: 3px solid #FFFFFF;
            overflow: hidden;
            background: #ddd;
            box-shadow: 0 3px 8px rgba(0,0,0,0.35);
          }

          .child-photo {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
          }

          .child-dot {
            width: 14px;
            height: 14px;
            border-radius: 7px;
            border: 2px solid #FFFFFF;
            margin-top: -7px;
            box-shadow: 0 1px 4px rgba(0,0,0,0.3);
          }

          .child-name {
            margin-top: 5px;
            background: rgba(239, 126, 86, 0.95);
            color: #fff;
            font-size: 12px;
            font-weight: bold;
            padding: 4px 10px;
            border-radius: 10px;
            box-shadow: 0 2px 6px rgba(0,0,0,0.25);
            white-space: nowrap;
          }

          .leaflet-popup-content-wrapper {
            border-radius: 12px;
          }
        </style>
      </head>
      <body>
        <div id="map"></div>

        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <script>
          var children = ${JSON.stringify(validItems)};
          var map = L.map('map', { zoomControl: false }).setView([${center.lat}, ${center.lng}], 12);

          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap contributors'
          }).addTo(map);

          var bounds = [];

          function getStatusColor(status) {
            if (status === "Tracking active") return "#4CAF50";
            if (status === "Tracking stopped") return "#F44336";
            if (status === "Offline") return "#9E9E9E";
            return "#9E9E9E";
          }

          children.forEach(function(child) {
            var imageSrc = child.imageUrl && child.imageUrl.trim() !== ""
              ? child.imageUrl
              : "https://via.placeholder.com/50x50.png?text=C";

            var html = \`
              <div class="child-marker" data-id="\${child.id}">
                <div class="child-photo-wrap">
                  <img class="child-photo" src="\${imageSrc}" />
                </div>
                <div class="child-dot" style="background:\${getStatusColor(child.status)};"></div>
                <div class="child-name">\${child.name}</div>
              </div>
            \`;

            var icon = L.divIcon({
              html: html,
              className: '',
              iconSize: [90, 80],
              iconAnchor: [45, 40],
              popupAnchor: [0, -35]
            });

            var marker = L.marker([child.lat, child.lng], { icon: icon }).addTo(map);

            marker.bindPopup(child.name + " - " + child.status);

            marker.on('click', function() {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'select-child',
                id: child.id
              }));
            });

            bounds.push([child.lat, child.lng]);
          });

          if (bounds.length > 1) {
            map.fitBounds(bounds, { padding: [40, 40] });
          } else if (bounds.length === 1) {
            map.setView(bounds[0], 15);
          }

          window.addEventListener('message', function(event) {
            try {
              var data = JSON.parse(event.data);
              if (data.type === 'locate-first' && bounds.length > 0) {
                if (bounds.length > 1) {
                  map.fitBounds(bounds, { padding: [40, 40] });
                } else {
                  map.setView(bounds[0], 15);
                }
              }
            } catch (e) {}
          });
        </script>
      </body>
      </html>
    `;
  };

  const handleWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event?.nativeEvent?.data || "{}");

      if (data.type === "select-child") {
        const found = children.find((item) => item.idenf === Number(data.id));
        if (found) {
          setSelectedChild(found);
        }
      }
    } catch (error) {
      console.log("WebView message parse error:", error);
    }
  };

  const handleLocate = () => {
    if (webViewRef.current) {
      webViewRef.current.postMessage(
        JSON.stringify({ type: "locate-first" })
      );
    }
  };

  return (
    <View style={Styles.container}>
      <SecondeNavBar />

      <View style={Styles.mapContainer}>
        {childrenWithCoords.length > 0 ? (
          <WebView
            ref={webViewRef}
            originWhitelist={["*"]}
            source={{ html: generateHTML(childrenWithCoords) }}
            style={Styles.mapImage}
            javaScriptEnabled
            domStorageEnabled
            scrollEnabled={false}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            onMessage={handleWebViewMessage}
          />
        ) : (
          <Image
            source={require("../../assets/images/mapPicture.png")}
            style={Styles.mapImage}
            resizeMode="cover"
          />
        )}

        <View style={Styles.titleOverlay}>
          <Text style={Styles.titleText}>
            {t("growSafe.tabsPage.home.title")}
          </Text>
        </View>

        {loading && (
          <View style={Styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#EF7E56" />
            <Text style={Styles.loadingText}>Loading locations...</Text>
          </View>
        )}

        <View style={Styles.mapControls}>
          <TouchableOpacity
            style={Styles.mapControlButton}
            onPress={handleRefresh}
          >
            <Ionicons name="refresh" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={Styles.mapControlButton}
            onPress={handleLocate}
          >
            <Ionicons name="locate" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {selectedChild && (
          <View style={Styles.selectedChildCard}>
            <Image
              source={selectedChild.profilePic}
              style={Styles.selectedChildImage}
            />
            <View style={Styles.selectedChildInfo}>
              <Text style={Styles.selectedChildName}>{selectedChild.name}</Text>
              <View style={Styles.selectedChildDetails}>
                <View
                  style={[
                    Styles.statusBadge,
                    { backgroundColor: getStatusColor(selectedChild.status) },
                  ]}
                >
                  <Text style={Styles.statusText}>{selectedChild.status}</Text>
                </View>
                <Text style={Styles.lastSeenText}>
                  {selectedChild.lastSeen}
                </Text>
              </View>
              <Text style={Styles.addressText}>
                {selectedChild.reachable
                  ? selectedChild.address
                  : selectedChild.error || "Offline"}
              </Text>
              <View style={Styles.batteryContainer}>
                <Ionicons
                  name="battery-charging"
                  size={16}
                  color={getBatteryColor(selectedChild.battery)}
                />
                <Text
                  style={[
                    Styles.batteryText,
                    { color: getBatteryColor(selectedChild.battery) },
                  ]}
                >
                  {selectedChild.battery === null ||
                  selectedChild.battery === undefined
                    ? "--"
                    : `${selectedChild.battery}%`}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={Styles.closeButton}
              onPress={() => setSelectedChild(null)}
            >
              <Ionicons name="close" size={20} color="#666" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      <ChildList />
    </View>
  );
}

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  mapContainer: {
    flex: 1,
    width: "100%",
    position: "relative",
  },
  mapImage: {
    width: "100%",
    height: "100%",
  },
  titleOverlay: {
    position: "absolute",
    top: 20,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 5,
    pointerEvents: "none",
  },
  titleText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.06, 24),
    fontWeight: "bold",
    color: "#000",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  subtitleText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.035, 14),
    color: "#FFFFFF",
    marginTop: 5,
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  markerContainer: {
    alignItems: "center",
    zIndex: 10,
  },
  markerImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    shadowColor: "#000",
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
    borderColor: "#FFFFFF",
    marginTop: -7,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  markerNameBadge: {
    backgroundColor: "rgba(239, 126, 86, 0.9)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  markerNameText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "bold",
    fontFamily: "Poppins",
  },
  mapControls: {
    position: "absolute",
    top: 120,
    right: 20,
    flexDirection: "column",
    gap: 10,
  },
  mapControlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(239, 126, 86, 0.9)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  selectedChildCard: {
    position: "absolute",
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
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
    borderColor: "#EF7E56",
  },
  selectedChildInfo: {
    flex: 1,
    marginLeft: 20,
  },
  selectedChildName: {
    fontFamily: "Poppins",
    fontSize: 20,
    fontWeight: "bold",
    color: "#000000",
    marginBottom: 5,
  },
  selectedChildDetails: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 15,
    marginRight: 10,
  },
  statusText: {
    fontFamily: "Poppins",
    fontSize: 13,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  lastSeenText: {
    fontFamily: "Poppins",
    fontSize: 13,
    color: "#666666",
  },
  addressText: {
    fontFamily: "Poppins",
    fontSize: 13,
    color: "#333333",
    marginBottom: 5,
  },
  batteryContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  batteryText: {
    fontFamily: "Poppins",
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 5,
  },
  closeButton: {
    padding: 10,
    backgroundColor: "#F8F9FA",
    borderRadius: 20,
  },
  loadingOverlay: {
    position: "absolute",
    top: "45%",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 30,
  },
  loadingText: {
    marginTop: 10,
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },
});