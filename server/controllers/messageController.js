import axios from "axios"
import googleGenAI from "../configs/openai.js"
import Chat from "../models/Chat.js"
import User from "../models/User.js"
import {v2 as cloudinary} from 'cloudinary'



// Text-based AI Chat Message Controller
export const textMessageController=async (req,res)=>{
    try {
        const userId=req.user._id
        const {chatId,prompt}=req.body

         // Check creddits
         if(req.user.credits<1){
            return res.json({success:false,message:"You dont have enough credits yo use this feature"})
        }

        const chat=await Chat.findOne({userId,_id:chatId})
        
        // Check if chat exists
        if(!chat){
            return res.json({success:false,message:"Chat not found"})
        }
        
        chat.messages.push({role:"user",content:prompt,timestamp:Date.now(),isImage:false})

        const response = await googleGenAI.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
                {
                    role: "user",
                    parts: [{ text: prompt }]
                }
            ]
        });
        
        const reply = {
            role: "assistant",
            content: response.text,
            timestamp: Date.now(),
            isImage: false
        };
        res.json({success:true,reply})

        chat.messages.push(reply)
        await chat.save()

        await User.updateOne({_id:userId},{$inc:{credits:-1}})
    } catch (error) {
        res.json({success:false,message:error.message})
    }
}

// Image Generation message controller
export const imageMessageController=async (req,res)=>{
    try {
        const userId=req.user._id

        // Check credits
        if(req.user.credits<2){
            return res.json({success:false,message:"You don't have enough credits to use this feature"})
        }
        const {prompt,chatId,isPublished}=req.body
        // Find Chat
        const chat=await Chat.findOne({userId,_id:chatId})
        
        // Check if chat exists
        if(!chat){
            return res.json({success:false,message:"Chat not found"})
        }
        chat.messages.push({role:"user",content:prompt,timestamp:Date.now(),isImage:false})

        // Encode the prompt
        const encodedPrompt=encodeURIComponent(prompt)

        //fetch clipdrop api
        const formData = new FormData()
        formData.append('prompt', encodedPrompt)
        const {data}=await axios.post('https://clipdrop-api.co/text-to-image/v1',formData,{
            headers: {
                'x-api-key': process.env.CLIPDROP_API_KEY,
              },
              responseType:"arraybuffer"
        })

        // Convert to Base64
        
        const base64Image =`data:image/png;base64,${Buffer.from(data, "binary").toString('base64')}`

        const {secure_url}=await cloudinary.uploader.upload(base64Image)

        const reply={role:'assistant',content:secure_url,timestamp:Date.now(),isImage:true,isPublished}
        res.json({success:true,reply}) 
        
        chat.messages.push(reply)
        await chat.save()

        await User.updateOne({_id:userId},{$inc:{credits:-2}})

    } catch (error) {
        res.json({success:false,message:error.message})
    }
}

// export const imageMessageController = async (req, res) => {
//     try {
//       const userId = req.user._id;
//       const { prompt, chatId, isPublished } = req.body;
  
//       // Check credits
//     //   if (req.user.credits < 2) {
//     //     return res.json({
//     //       success: false,
//     //       message: "You don't have enough credits to use this feature",
//     //     });
//     //   }
  
//       // Find chat
//       const chat = await Chat.findOne({ userId, _id: chatId });
//       if (!chat) {
//         return res.json({ success: false, message: "Chat not found" });
//       }
  
//       chat.messages.push({
//         role: "user",
//         content: prompt,
//         timestamp: Date.now(),
//         isImage: false,
//       });
  
//       // Encode prompt
//       const encodedPrompt = encodeURIComponent(prompt);
  
//       // Construct ImageKit AI Generation URL
//       const generateImageUrl = `${process.env.IMAGEKIT_URL_ENDPOINT}/ik-genimg-prompt-${encodedPrompt}/quickgpt/${Date.now()}.png`;
  
//       // Trigger the image generation
//       const aiImageResponse = await axios.get(generateImageUrl, {
//         responseType: "arraybuffer",
//       });

//       // Convert to Base64       
//         const base64Image =`data:image/png;base64,${Buffer.from(aiImageResponse.data, "binary").toString('base64')}`

//     // Convert to ImageKit file
//     const file = await toFile(base64Image);

//         // Upload to ImageKit Media Library
//         const uploadResponse=await imagekit.files.upload({
//             file,
//             fileName:`${Date.now()}.png`,
//             folder:"quickgpt"
//         })
  
//       // Check response
//       if (aiImageResponse.status !== 200) {
//         return res.json({
//           success: false,
//           message: "Failed to generate image from ImageKit",
//         });
//       }
  
//       // The image is already hosted by ImageKit — no upload needed
//       const reply = {
//         role: "assistant",
//         content: generateImageUrl,
//         timestamp: Date.now(),
//         isImage: true,
//         isPublished,
//       };
  
//       res.json({ success: true, reply });
  
//       // Save in chat + deduct credits
//       chat.messages.push(reply);
//       await chat.save();
//       await User.updateOne({ _id: userId }, { $inc: { credits: -2 } });
//     } catch (error) {
//       res.json({ success: false, message: error.message });
//     }
//   };



// export const imageMessageController = async (req, res) => {
//     try {
//       const userId = req.user._id;
//       const { prompt, chatId, isPublished } = req.body;
  
//       // Find chat
//       const chat = await Chat.findOne({ userId, _id: chatId });
//       if (!chat) {
//         return res.json({ success: false, message: "Chat not found" });
//       }
  
//       chat.messages.push({
//         role: "user",
//         content: prompt,
//         timestamp: Date.now(),
//         isImage: false,
//       });
  
//       const encodedPrompt = encodeURIComponent(prompt);
//       const fileName = `${Date.now()}.png`;
//       const generateImageUrl = `${process.env.IMAGEKIT_URL_ENDPOINT}/ik-genimg-prompt-${encodedPrompt}/quickgpt/${fileName}`;
  
//       // Polling until the image is ready
//       let aiImageResponse;
//       const maxRetries = 10; // max attempts
//       const delay = 2000; // 2 seconds
//       let imageReady = false;
  
//       for (let i = 0; i < maxRetries; i++) {
//         aiImageResponse = await axios.get(generateImageUrl, { responseType: "arraybuffer" });
//         const textCheck = aiImageResponse.data.toString("utf-8");
  
//         if (!textCheck.includes("The asset is currently being prepared")) {
//           imageReady = true;
//           break;
//         }
  
//         await new Promise((r) => setTimeout(r, delay));
//       }
  
//       if (!imageReady) {
//         return res.json({
//           success: false,
//           message: "Image generation is taking too long. Please try again.",
//         });
//       }
  
//       // Convert to Base64
//       const base64Image = `data:image/png;base64,${Buffer.from(aiImageResponse.data, "binary").toString("base64")}`;
  
//       // Convert to ImageKit file
//       const file = await toFile(base64Image);
  
//       // Upload to ImageKit
//       const uploadResponse = await imagekit.files.upload({
//         file,
//         fileName,
//         folder: "quickgpt",
//       });
  
//       const reply = {
//         role: "assistant",
//         content: uploadResponse.url,
//         timestamp: Date.now(),
//         isImage: true,
//         isPublished,
//       };
  
//       res.json({ success: true, reply });
  
//       // Save in chat + deduct credits
//       chat.messages.push(reply);
//       await chat.save();
//       await User.updateOne({ _id: userId }, { $inc: { credits: -2 } });
//     } catch (error) {
//       console.error(error);
//       res.json({ success: false, message: error.message });
//     }
//   };
  