import React, { useState, useEffect, useRef } from "react";
import { View, Text, Button, ActivityIndicator, Image, StyleSheet, ScrollView } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import Constants from "expo-constants";
import axios from "axios";
import API_BASE_URL from "../config/ipconfig"; // Adjust path

const GOOGLE_API_KEY = Constants.expoConfig?.extra?.googleApiKey;

export default function Index() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [plateText, setPlateText] = useState("");
  const [vehicleData, setVehicleData] = useState<any>(null);

  useEffect(() => {
    if (!permission) {
      requestPermission();
    }
  }, [permission]);

  const getVehicleByPlate = async (licensePlate: string) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/vehicle/${licensePlate}`);
      return response.data;
    } catch (error: any) {
      console.error("Error fetching vehicle:", error.response?.data || error.message);
      throw error;
    }
  };

  const captureAndExtract = async () => {
    if (!cameraRef.current) return;

    setLoading(true);
    setPlateText("");
    setVehicleData(null);

    try {
      // Capture photo
      const photo = await cameraRef.current.takePictureAsync({ base64: true });
      setCapturedImage(photo.uri);

      // Google Vision API request
      const response = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${GOOGLE_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requests: [
              {
                image: { content: photo.base64 },
                features: [{ type: "TEXT_DETECTION" }],
              },
            ],
          }),
        }
      );

      const data = await response.json();
      const allText =
        data.responses?.[0]?.fullTextAnnotation?.text ||
        data.responses?.[0]?.textAnnotations?.[0]?.description ||
        "";

      if (!allText) {
        setPlateText("❌ No text detected");
        setLoading(false);
        return;
      }

      // Match license plate pattern
      const plateRegex = /([A-Z]{2,3}[-\s]?\d{3,4})|(\d{2,3}[-\s]?[A-Z]{2,3})/g;
      const match = allText.match(plateRegex);

      if (match && match.length > 0) {
        const detectedPlate = match[0];
        setPlateText(detectedPlate);

        // Fetch vehicle details from backend
        try {
          const vehicle = await getVehicleByPlate(detectedPlate);
          setVehicleData(vehicle);
        } catch (err) {
          setVehicleData({ error: "Vehicle not found in database." });
        }
      } else {
        setPlateText("❌ No number plate pattern found");
      }
    } catch (error) {
      console.error(error);
      setPlateText("⚠️ Error detecting number plate");
    } finally {
      setLoading(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.container}>
        <Text>Requesting camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text>Camera permission is required.</Text>
        <Button title="Grant permission" onPress={requestPermission} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {!capturedImage ? (
        <CameraView style={styles.camera} ref={cameraRef} facing="back" />
      ) : (
        <Image source={{ uri: capturedImage }} style={styles.capturedImage} />
      )}

      {loading ? (
        <ActivityIndicator size="large" color="#007BFF" style={{ marginTop: 10 }} />
      ) : (
        <>
          <Button title="📸 Capture Plate" onPress={captureAndExtract} />
          {capturedImage && <Button title="🔁 Retake" onPress={() => { setCapturedImage(null); setPlateText(""); setVehicleData(null); }} />}
        </>
      )}

      {plateText !== "" && (
        <View style={styles.resultBox}>
          <Text style={styles.resultLabel}>Detected Number Plate:</Text>
          <Text style={styles.resultText}>{plateText}</Text>
        </View>
      )}

      {vehicleData && (
        <View style={styles.resultBox}>
          <Text style={styles.resultLabel}>Vehicle Details:</Text>
          {vehicleData.error ? (
            <Text style={styles.resultText}>{vehicleData.error}</Text>
          ) : (
            <>
              <Text>Owner: {vehicleData.email}</Text>
              <Text>Model: {vehicleData.model}</Text>
              <Text>Color: {vehicleData.color}</Text>
              <Text>Made In: {vehicleData.make}</Text>
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
  },
  camera: {
    width: "100%",
    height: 400,
    borderRadius: 10,
    overflow: "hidden",
  },
  capturedImage: {
    width: "100%",
    height: 400,
    borderRadius: 10,
    marginBottom: 10,
  },
  resultBox: {
    marginTop: 15,
    backgroundColor: "#fff",
    padding: 10,
    borderRadius: 10,
    width: "95%",
    elevation: 2,
  },
  resultLabel: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 5,
  },
  resultText: {
    fontSize: 18,
    color: "#007BFF",
    fontWeight: "bold",
    textAlign: "center",
  },
});
