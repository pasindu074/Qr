import React, { useState, useEffect, useRef } from "react";
import { View, Text, Button, ActivityIndicator, Image, StyleSheet } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import Constants from "expo-constants";

const GOOGLE_API_KEY = Constants.expoConfig?.extra?.googleApiKey;


export default function Index() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [plateText, setPlateText] = useState("");

  useEffect(() => {
    if (!permission) {
      requestPermission();
    }
  }, [permission]);

  const captureAndExtract = async () => {
    if (!cameraRef.current) return;

    setLoading(true);
    setPlateText("");

    try {
      const photo = await cameraRef.current.takePictureAsync({ base64: true });
      setCapturedImage(photo.uri);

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

      const plateRegex = /([A-Z]{2,3}[-\s]?\d{3,4})|(\d{2,3}[-\s]?[A-Z]{2,3})/g;
      const match = allText.match(plateRegex);

      if (match && match.length > 0) {
        setPlateText(match[0]);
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
    <View style={styles.container}>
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
          {capturedImage && (
            <Button title="🔁 Retake" onPress={() => setCapturedImage(null)} />
          )}
        </>
      )}

      {plateText !== "" && (
        <View style={styles.resultBox}>
          <Text style={styles.resultLabel}>Detected Number Plate:</Text>
          <Text style={styles.resultText}>{plateText}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
  },
  camera: {
    width: "100%",
    height: "70%",
    borderRadius: 10,
    overflow: "hidden",
  },
  capturedImage: {
    width: "100%",
    height: "70%",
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
    fontSize: 22,
    color: "#007BFF",
    fontWeight: "bold",
    textAlign: "center",
  },
});
